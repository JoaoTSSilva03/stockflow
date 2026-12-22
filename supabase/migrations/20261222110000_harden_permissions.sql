-- Corrige as permissões do schema inicial. Princípios:
--   1. o papel vem apenas da base de dados e só um admin o altera;
--   2. contas novas ou desativadas não têm acesso a nada;
--   3. o stock só muda através de create_movement/resolve_return, que validam
--      quem pede e registam sempre o utilizador da sessão.

-- ── Contas ───────────────────────────────────────────────────────────────────

-- Os metadados do registo são escolhidos por quem se regista: nunca ler deles o papel.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email, role, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', 'Novo Utilizador'),
    new.email,
    'caixa',
    false
  );
  return new;
end;
$$;

-- Um perfil sem estado definido contava como ativo na aplicação.
update public.profiles set active = true where active is null;
alter table public.profiles alter column active set not null;

-- Uma conta inativa não tem papel, pelo que falha todas as políticas abaixo.
create or replace function public.get_user_role()
returns text
language sql
security definer
stable
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid() and active;
$$;

-- ── Funções de stock ─────────────────────────────────────────────────────────

-- O utilizador deixa de ser um parâmetro: passa a ser sempre o da sessão.
drop function public.resolve_return(uuid, text, uuid);
drop function public.create_movement(uuid, uuid, text, integer, uuid, uuid, uuid, text);

create or replace function public.create_movement(
  p_product_id uuid,
  p_warehouse_id uuid,
  p_type text,
  p_quantity integer,
  p_destination_warehouse_id uuid default null,
  p_batch_id uuid default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text := public.get_user_role();
  v_movement_id uuid;
  v_current_stock integer;
  v_new_stock integer;
begin
  -- Validar tipo
  if p_type not in ('in', 'out', 'transfer', 'adjustment') then
    raise exception 'Tipo de movimento inválido: %', p_type;
  end if;

  -- O caixa só regista entradas e saídas; transferir e ajustar cabe ao admin e ao gestor
  if v_role is null
     or v_role not in ('admin', 'gestor', 'caixa')
     or (v_role = 'caixa' and p_type not in ('in', 'out')) then
    raise exception 'Sem permissão para este movimento' using errcode = '42501';
  end if;

  -- Validar quantidade
  if p_quantity <= 0 then
    raise exception 'A quantidade deve ser superior a 0';
  end if;

  -- Para transferências, destino é obrigatório
  if p_type = 'transfer' and p_destination_warehouse_id is null then
    raise exception 'Transferências requerem um armazém de destino';
  end if;

  -- Obter stock atual (com lock para evitar race conditions)
  select quantity into v_current_stock
  from public.inventory
  where product_id = p_product_id and warehouse_id = p_warehouse_id
  for update;

  -- Se não existe registo de inventário, criar com 0
  if v_current_stock is null then
    if p_type in ('out', 'transfer') then
      raise exception 'Stock insuficiente: produto não existe nesta localização';
    end if;
    insert into public.inventory (product_id, warehouse_id, quantity)
    values (p_product_id, p_warehouse_id, 0);
    v_current_stock := 0;
  end if;

  -- Validar stock para saídas e transferências
  if p_type in ('out', 'transfer') and v_current_stock < p_quantity then
    raise exception 'Stock insuficiente: disponível = %, pedido = %', v_current_stock, p_quantity;
  end if;

  -- Atualizar inventário de origem
  if p_type = 'in' then
    v_new_stock := v_current_stock + p_quantity;
  elsif p_type in ('out', 'transfer') then
    v_new_stock := v_current_stock - p_quantity;
  elsif p_type = 'adjustment' then
    v_new_stock := p_quantity; -- adjustment define o valor absoluto
  end if;

  update public.inventory
  set quantity = v_new_stock, updated_at = now()
  where product_id = p_product_id and warehouse_id = p_warehouse_id;

  -- Para transferências: incrementar stock no destino
  if p_type = 'transfer' then
    insert into public.inventory (product_id, warehouse_id, quantity)
    values (p_product_id, p_destination_warehouse_id, p_quantity)
    on conflict (product_id, warehouse_id)
    do update set quantity = inventory.quantity + p_quantity, updated_at = now();
  end if;

  -- Inserir movimento
  insert into public.movements (
    product_id, warehouse_id, destination_warehouse_id,
    batch_id, type, quantity, user_id, notes
  )
  values (
    p_product_id, p_warehouse_id, p_destination_warehouse_id,
    p_batch_id, p_type, p_quantity, v_user_id, p_notes
  )
  returning id into v_movement_id;

  -- Inserir no audit log
  insert into public.audit_logs (entity, entity_id, action, user_id, new_data)
  values (
    'movement',
    v_movement_id,
    p_type,
    v_user_id,
    jsonb_build_object(
      'product_id', p_product_id,
      'warehouse_id', p_warehouse_id,
      'destination_warehouse_id', p_destination_warehouse_id,
      'quantity', p_quantity,
      'old_stock', v_current_stock,
      'new_stock', v_new_stock,
      'type', p_type,
      'notes', p_notes
    )
  );

  return v_movement_id;
end;
$$;

create or replace function public.resolve_return(
  p_return_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_return record;
  v_user_id uuid := auth.uid();
  v_role text := public.get_user_role();
begin
  if v_role is null or v_role not in ('admin', 'gestor') then
    raise exception 'Sem permissão para resolver devoluções' using errcode = '42501';
  end if;

  -- Validar ação
  if p_action not in ('restock', 'scrap') then
    raise exception 'Ação inválida: %. Use restock ou scrap.', p_action;
  end if;

  -- Obter devolução
  select * into v_return
  from public.returns
  where id = p_return_id and status = 'pending'
  for update;

  if not found then
    raise exception 'Devolução não encontrada ou já resolvida';
  end if;

  -- Se reintegrar: criar movimento de entrada
  if p_action = 'restock' then
    perform public.create_movement(
      v_return.product_id,
      coalesce(v_return.warehouse_id, (select id from public.warehouses limit 1)),
      'in',
      v_return.quantity,
      null, null,
      'Reintegração de devolução #' || p_return_id
    );
  end if;

  -- Atualizar estado da devolução
  update public.returns
  set
    status = case when p_action = 'restock' then 'restocked' else 'scrapped' end,
    resolved_by = v_user_id,
    resolved_at = now()
  where id = p_return_id;

  -- Audit log
  insert into public.audit_logs (entity, entity_id, action, user_id, new_data)
  values (
    'return',
    p_return_id,
    'resolve_' || p_action,
    v_user_id,
    jsonb_build_object(
      'product_id', v_return.product_id,
      'quantity', v_return.quantity,
      'action', p_action
    )
  );
end;
$$;

create or replace function public.get_dashboard_kpis()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total_products integer;
  v_total_capital numeric;
  v_movements_today integer;
  v_active_alerts integer;
begin
  if public.get_user_role() is null then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;

  select count(*) into v_total_products
  from public.products where active = true;

  select coalesce(sum(i.quantity * p.cost_price), 0) into v_total_capital
  from public.inventory i
  join public.products p on p.id = i.product_id;

  select count(*) into v_movements_today
  from public.movements
  where created_at >= current_date;

  select count(*) into v_active_alerts
  from public.alerts_view;

  return jsonb_build_object(
    'total_products', v_total_products,
    'total_capital', v_total_capital,
    'movements_today', v_movements_today,
    'active_alerts', v_active_alerts
  );
end;
$$;

-- ── Políticas RLS ────────────────────────────────────────────────────────────

drop policy "Anyone can read profiles" on public.profiles;
drop policy "Users can update own profile data" on public.profiles;

create policy "Active users can view profiles"
  on public.profiles for select
  using (id = (select auth.uid()) or (select public.get_user_role()) is not null);

drop policy "Authenticated users can view products" on public.products;
create policy "Active users can view products"
  on public.products for select
  using ((select public.get_user_role()) is not null);

drop policy "Authenticated users can view warehouses" on public.warehouses;
create policy "Active users can view warehouses"
  on public.warehouses for select
  using ((select public.get_user_role()) is not null);

drop policy "Authenticated users can view inventory" on public.inventory;
create policy "Active users can view inventory"
  on public.inventory for select
  using ((select public.get_user_role()) is not null);

drop policy "Authenticated users can view batches" on public.batches;
create policy "Active users can view batches"
  on public.batches for select
  using ((select public.get_user_role()) is not null);

drop policy "Authenticated users can view movements" on public.movements;
create policy "Active users can view movements"
  on public.movements for select
  using ((select public.get_user_role()) is not null);

drop policy "Authenticated users can view returns" on public.returns;
create policy "Active users can view returns"
  on public.returns for select
  using ((select public.get_user_role()) is not null);

drop policy "Authenticated users can view audit logs" on public.audit_logs;
create policy "Active users can view audit logs"
  on public.audit_logs for select
  using ((select public.get_user_role()) is not null);

-- Escritas diretas que contornavam as funções e o registo de auditoria.
drop policy "System can manage inventory" on public.inventory;
drop policy "Operational roles can create movements" on public.movements;
drop policy "Gestor can resolve returns" on public.returns;
drop policy "System can insert audit logs" on public.audit_logs;

drop policy "Caixa can create returns" on public.returns;
create policy "Operational roles can create own pending returns"
  on public.returns for insert
  with check (
    (select public.get_user_role()) in ('admin', 'gestor', 'caixa')
    and user_id = (select auth.uid())
    and status = 'pending'
    and resolved_by is null
    and resolved_at is null
  );

-- As vistas corriam com os privilégios do dono e ignoravam as políticas acima.
alter view public.low_stock_alerts set (security_invoker = true);
alter view public.expiring_batches set (security_invoker = true);
alter view public.alerts_view set (security_invoker = true);

-- ── Privilégios ──────────────────────────────────────────────────────────────

-- Partir do zero e conceder apenas o que a aplicação precisa.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on all tables in schema public to authenticated;
grant update, delete on public.profiles to authenticated;
grant insert, update, delete on public.products, public.warehouses, public.batches to authenticated;
grant insert on public.returns to authenticated;

grant execute on function
  public.get_user_role(),
  public.create_movement(uuid, uuid, text, integer, uuid, uuid, text),
  public.resolve_return(uuid, text),
  public.get_dashboard_kpis()
to authenticated;
