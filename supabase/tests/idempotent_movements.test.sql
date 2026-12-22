-- Reenviar o mesmo movimento não pode alterar o stock duas vezes.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

truncate public.products, public.warehouses, public.audit_logs cascade;

insert into auth.users (id, email, aud, role) values
  ('a0000000-0000-0000-0000-000000000001', 'caixa@test.local', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000002', 'auditor@test.local', 'authenticated', 'authenticated');
update public.profiles set role = 'caixa',   active = true where email = 'caixa@test.local';
update public.profiles set role = 'auditor', active = true where email = 'auditor@test.local';
insert into public.products (id, sku, name) values ('b0000000-0000-0000-0000-000000000001', 'TST-1', 'Teste');
insert into public.warehouses (id, name) values ('c0000000-0000-0000-0000-000000000001', 'Armazém 1');

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
set local role authenticated;
create temp table envios as
  select public.create_movement_once('e0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 5) as id;
insert into envios
  select public.create_movement_once('e0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 5);

select is((select count(distinct id)::int from envios), 1, 'o reenvio devolve o movimento original');
select is((select quantity from public.inventory), 5, 'o stock só muda uma vez');
select is((select count(*)::int from public.movements), 1, 'só fica um movimento registado');
select throws_ok(
  $$select public.create_movement_once(null, 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 1)$$,
  'P0001', null, 'o identificador é obrigatório');
select throws_ok(
  $$select public.create_movement_once('e0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'adjustment', 9)$$,
  '42501', null, 'as permissões de cada papel mantêm-se');
reset role;

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-0000-0000-000000000002", "role": "authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select public.create_movement_once('e0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in', 1)$$,
  '42501', null, 'auditor continua sem criar movimentos');
reset role;

select * from finish();
rollback;
