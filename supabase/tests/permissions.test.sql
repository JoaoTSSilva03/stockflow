-- Testes de permissões: cada bloco age como um utilizador autenticado real,
-- com as mesmas políticas RLS que se aplicam à aplicação.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(36);

-- ── Preparação ───────────────────────────────────────────────────────────────

-- Ignorar os dados de exemplo; a transação é revertida no fim.
truncate public.products, public.warehouses, public.audit_logs cascade;

create function pg_temp.new_user(p_id uuid, p_email text, p_meta jsonb default '{}')
returns void language sql as $$
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (p_id, p_email, p_meta, 'authenticated', 'authenticated');
$$;

create function pg_temp.login(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_id::text, true);
end;
$$;

select pg_temp.new_user('a0000000-0000-0000-0000-000000000001', 'admin@test.local');
select pg_temp.new_user('a0000000-0000-0000-0000-000000000002', 'gestor@test.local');
select pg_temp.new_user('a0000000-0000-0000-0000-000000000003', 'caixa@test.local');
select pg_temp.new_user('a0000000-0000-0000-0000-000000000004', 'auditor@test.local');
select pg_temp.new_user('a0000000-0000-0000-0000-000000000005', 'inativo@test.local');
select pg_temp.new_user('a0000000-0000-0000-0000-000000000006', 'intruso@test.local',
  '{"name": "Intruso", "role": "admin"}');

select is(
  (select role from public.profiles where id = 'a0000000-0000-0000-0000-000000000006'),
  'caixa', 'o registo ignora o papel pedido pelo próprio utilizador');
select is(
  (select active from public.profiles where id = 'a0000000-0000-0000-0000-000000000006'),
  false, 'uma conta nova fica inativa até um admin a aprovar');

update public.profiles set role = 'admin',   active = true  where email = 'admin@test.local';
update public.profiles set role = 'gestor',  active = true  where email = 'gestor@test.local';
update public.profiles set role = 'caixa',   active = true  where email = 'caixa@test.local';
update public.profiles set role = 'auditor', active = true  where email = 'auditor@test.local';
update public.profiles set role = 'admin',   active = false where email = 'inativo@test.local';

insert into public.products (id, sku, name, min_stock)
values ('b0000000-0000-0000-0000-000000000001', 'TST-1', 'Produto de teste', 50);
insert into public.warehouses (id, name) values
  ('c0000000-0000-0000-0000-000000000001', 'Armazém 1'),
  ('c0000000-0000-0000-0000-000000000002', 'Armazém 2');
insert into public.inventory (product_id, warehouse_id, quantity)
values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 10);
insert into public.returns (id, product_id, warehouse_id, quantity, user_id)
values ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
        'c0000000-0000-0000-0000-000000000001', 2, 'a0000000-0000-0000-0000-000000000003');

-- ── Sem sessão ───────────────────────────────────────────────────────────────

set local role anon;
select throws_ok('select * from public.products', '42501', null, 'anónimo não lê produtos');
select throws_ok('select * from public.alerts_view', '42501', null, 'anónimo não lê alertas através da vista');
select throws_ok('select public.get_dashboard_kpis()', '42501', null, 'anónimo não executa os KPIs');
select throws_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 1)$$,
  '42501', null, 'anónimo não cria movimentos');
reset role;

-- Apanha também tabelas, vistas e funções acrescentadas no futuro.
select is_empty(
  $$select c.relname::text from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
      and has_table_privilege('anon', c.oid, 'select, insert, update, delete')
    union all
    select p.proname::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')$$,
  'anónimo não tem privilégios em nada do schema public');

-- ── Funcionário (caixa) ──────────────────────────────────────────────────────

select pg_temp.login('a0000000-0000-0000-0000-000000000003');
set local role authenticated;

update public.profiles set role = 'admin' where id = auth.uid();
select is((select role from public.profiles where id = auth.uid()), 'caixa',
  'caixa não consegue tornar-se admin');

select lives_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 5)$$,
  'caixa regista uma entrada');
select lives_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'out', 3)$$,
  'caixa regista uma saída');
select is((select quantity from public.inventory), 12, 'o stock reflete a entrada e a saída');
select is((select count(*)::int from public.movements where user_id = auth.uid()), 2,
  'os movimentos ficam em nome de quem os fez');
select throws_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'out', 999)$$,
  'P0001', null, 'uma saída superior ao stock é recusada');
select throws_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'adjustment', 999)$$,
  '42501', null, 'caixa não ajusta stock');
select throws_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'transfer', 1, 'c0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'caixa não transfere stock');
select throws_ok(
  $$select public.resolve_return('d0000000-0000-0000-0000-000000000001', 'restock')$$,
  '42501', null, 'caixa não resolve devoluções');
select throws_ok(
  $$insert into public.movements (product_id, warehouse_id, type, quantity, user_id)
    values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 1, 'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'caixa não insere movimentos diretamente, nem em nome de outro');
select throws_ok(
  $$insert into public.audit_logs (entity, entity_id, action) values ('x', gen_random_uuid(), 'falso')$$,
  '42501', null, 'caixa não falsifica o registo de auditoria');
select throws_ok(
  $$insert into public.products (sku, name) values ('X', 'X')$$,
  '42501', null, 'caixa não cria produtos');
select lives_ok(
  $$insert into public.returns (product_id, quantity, user_id)
    values ('b0000000-0000-0000-0000-000000000001', 1, 'a0000000-0000-0000-0000-000000000003')$$,
  'caixa cria uma devolução');
select throws_ok(
  $$insert into public.returns (product_id, quantity, user_id)
    values ('b0000000-0000-0000-0000-000000000001', 1, 'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'caixa não cria devoluções em nome de outro');
select throws_ok(
  $$insert into public.returns (product_id, quantity, user_id, status)
    values ('b0000000-0000-0000-0000-000000000001', 1, 'a0000000-0000-0000-0000-000000000003', 'restocked')$$,
  '42501', null, 'caixa não cria devoluções já resolvidas');
reset role;

-- ── Auditor ──────────────────────────────────────────────────────────────────

select pg_temp.login('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select is((select count(*)::int from public.movements), 2, 'auditor lê movimentos');
select throws_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 1)$$,
  '42501', null, 'auditor não cria movimentos');
reset role;

-- ── Gestor ───────────────────────────────────────────────────────────────────

select pg_temp.login('a0000000-0000-0000-0000-000000000002');
set local role authenticated;
select lives_ok($$insert into public.products (sku, name) values ('TST-2', 'Novo')$$, 'gestor cria produtos');
select lives_ok(
  $$select public.create_movement('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'transfer', 4, 'c0000000-0000-0000-0000-000000000002')$$,
  'gestor transfere stock');
select results_eq(
  'select quantity from public.inventory order by warehouse_id', array[8, 4],
  'a transferência retira da origem e soma ao destino');
select lives_ok(
  $$select public.resolve_return('d0000000-0000-0000-0000-000000000001', 'restock')$$,
  'gestor resolve uma devolução');
select is((select sum(quantity)::int from public.inventory), 14, 'a devolução volta ao stock');
select is((select count(*)::int from public.alerts_view), 1, 'gestor vê o alerta de stock mínimo');
select throws_ok('update public.inventory set quantity = 9999', '42501', null,
  'gestor não altera stock sem registar um movimento');
update public.profiles set role = 'admin' where id = auth.uid();
select is((select role from public.profiles where id = auth.uid()), 'gestor',
  'gestor não consegue tornar-se admin');
reset role;

-- ── Conta inativa ────────────────────────────────────────────────────────────

select pg_temp.login('a0000000-0000-0000-0000-000000000005');
set local role authenticated;
select is((select count(*)::int from public.products), 0, 'conta inativa não lê produtos, mesmo sendo admin');
select is((select count(*)::int from public.profiles), 1, 'conta inativa só vê o próprio perfil');
select throws_ok('select public.get_dashboard_kpis()', '42501', null, 'conta inativa não lê os KPIs');
reset role;

-- ── Admin ────────────────────────────────────────────────────────────────────

select pg_temp.login('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
update public.profiles set role = 'auditor', active = true where email = 'intruso@test.local';
select results_eq(
  $$select role, active from public.profiles where email = 'intruso@test.local'$$,
  $$values ('auditor'::text, true)$$, 'admin aprova contas e atribui papéis');
reset role;

select * from finish();
rollback;
