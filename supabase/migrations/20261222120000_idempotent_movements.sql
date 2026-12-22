-- Se a rede cair depois de o servidor gravar mas antes de responder, a aplicação
-- volta a enviar o movimento. O identificador gerado no dispositivo garante que
-- o stock só é alterado uma vez.
alter table public.movements add column client_id uuid unique;

create function public.create_movement_once(
  p_client_id uuid,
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
  v_movement_id uuid;
begin
  if p_client_id is null then
    raise exception 'Falta o identificador do movimento';
  end if;

  -- Dois envios simultâneos do mesmo movimento esperam um pelo outro
  perform pg_advisory_xact_lock(hashtextextended(p_client_id::text, 0));

  select id into v_movement_id
  from public.movements
  where client_id = p_client_id and user_id = auth.uid();

  if found then
    return v_movement_id;
  end if;

  -- As permissões e o stock são validados aqui
  v_movement_id := public.create_movement(
    p_product_id, p_warehouse_id, p_type, p_quantity,
    p_destination_warehouse_id, p_batch_id, p_notes
  );

  update public.movements set client_id = p_client_id where id = v_movement_id;

  return v_movement_id;
end;
$$;

revoke execute on function
  public.create_movement_once(uuid, uuid, uuid, text, integer, uuid, uuid, text)
from public, anon, authenticated;
grant execute on function
  public.create_movement_once(uuid, uuid, uuid, text, integer, uuid, uuid, text)
to authenticated;
