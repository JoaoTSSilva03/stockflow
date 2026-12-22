-- Dados de exemplo para desenvolvimento local. Não usar num projeto público:
-- as palavras-passe estão aqui escritas.
--   admin@stock.pt · gestor@stock.pt · caixa@stock.pt · auditor@stock.pt
--   palavra-passe de todas: stockflow-local

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('stockflow-local', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}', jsonb_build_object('name', u.name), now(), now(),
  '', '', '', ''
from (values
  ('10000000-0000-0000-0000-000000000001'::uuid, 'admin@stock.pt', 'Carlos Admin'),
  ('10000000-0000-0000-0000-000000000002'::uuid, 'gestor@stock.pt', 'Ana Gestora'),
  ('10000000-0000-0000-0000-000000000003'::uuid, 'caixa@stock.pt', 'João Caixa'),
  ('10000000-0000-0000-0000-000000000004'::uuid, 'auditor@stock.pt', 'Rita Auditora')
) as u (id, email, name);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id, 'email', email, 'email_verified', true), 'email', now(), now(), now()
from auth.users where email like '%@stock.pt';

update public.profiles
set role = split_part(email, '@', 1), active = true
where email like '%@stock.pt';

insert into public.products (id, sku, name, category, unit, cost_price, min_stock, barcode) values
  ('20000000-0000-0000-0000-000000000001', 'BEB-001', 'Água Mineral 1.5L', 'Bebidas', 'un', 0.35, 50, '5601234567890'),
  ('20000000-0000-0000-0000-000000000002', 'BEB-002', 'Sumo de Laranja 1L', 'Bebidas', 'un', 1.20, 30, '5601234567891'),
  ('20000000-0000-0000-0000-000000000003', 'ALI-001', 'Arroz Agulha 1kg', 'Alimentação', 'kg', 1.50, 40, '5601234567892'),
  ('20000000-0000-0000-0000-000000000004', 'ALI-002', 'Massa Esparguete 500g', 'Alimentação', 'un', 0.85, 35, '5601234567893'),
  ('20000000-0000-0000-0000-000000000005', 'LIM-001', 'Detergente Roupa 3L', 'Limpeza', 'un', 4.50, 15, '5601234567894'),
  ('20000000-0000-0000-0000-000000000006', 'LIM-002', 'Lixívia 2L', 'Limpeza', 'un', 1.80, 20, '5601234567895'),
  ('20000000-0000-0000-0000-000000000007', 'LAC-001', 'Leite Meio-Gordo 1L', 'Lacticínios', 'un', 0.65, 60, '5601234567896'),
  ('20000000-0000-0000-0000-000000000008', 'LAC-002', 'Iogurte Natural 4x125g', 'Lacticínios', 'un', 1.10, 25, '5601234567897'),
  ('20000000-0000-0000-0000-000000000009', 'HIG-001', 'Papel Higiénico 12 rolos', 'Higiene', 'un', 3.20, 10, '5601234567898'),
  ('20000000-0000-0000-0000-000000000010', 'HIG-002', 'Sabonete Líquido 500ml', 'Higiene', 'un', 2.10, 12, '5601234567899');

insert into public.warehouses (id, name, parent_id, type, qr_code) values
  ('30000000-0000-0000-0000-000000000001', 'Armazém Central', null, 'storage', 'QR-W1'),
  ('30000000-0000-0000-0000-000000000002', 'Corredor A — Bebidas', '30000000-0000-0000-0000-000000000001', 'corridor', 'QR-W2'),
  ('30000000-0000-0000-0000-000000000003', 'Corredor B — Alimentação', '30000000-0000-0000-0000-000000000001', 'corridor', 'QR-W3'),
  ('30000000-0000-0000-0000-000000000004', 'Prateleira A1', '30000000-0000-0000-0000-000000000002', 'shelf', 'QR-W4'),
  ('30000000-0000-0000-0000-000000000005', 'Prateleira A2', '30000000-0000-0000-0000-000000000002', 'shelf', 'QR-W5'),
  ('30000000-0000-0000-0000-000000000006', 'Prateleira B1', '30000000-0000-0000-0000-000000000003', 'shelf', 'QR-W6'),
  ('30000000-0000-0000-0000-000000000007', 'Armazém Secundário', null, 'storage', 'QR-W7');

-- O stock inicial entra como movimentos do gestor, pelo mesmo caminho que a aplicação usa.
select set_config('request.jwt.claims', '{"sub": "10000000-0000-0000-0000-000000000002"}', false);

select public.create_movement(p.id, w.id, 'in', s.quantity, null, null, 'Stock inicial')
from (values
  ('BEB-001', 'QR-W4', 120), ('BEB-002', 'QR-W4', 45), ('ALI-001', 'QR-W6', 80),
  ('ALI-002', 'QR-W6', 15),  ('LIM-001', 'QR-W5', 8),  ('LAC-001', 'QR-W4', 200),
  ('LAC-002', 'QR-W4', 30),  ('HIG-001', 'QR-W5', 22), ('HIG-002', 'QR-W5', 5),
  ('BEB-001', 'QR-W7', 60)
) as s (sku, qr_code, quantity)
join public.products p on p.sku = s.sku
join public.warehouses w on w.qr_code = s.qr_code;

select set_config('request.jwt.claims', '', false);

-- Validades relativas à data atual, para haver sempre alertas a mostrar.
insert into public.batches (product_id, warehouse_id, batch_code, expiry_date, quantity) values
  ('20000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000004', 'LT-LEITE-1', current_date + 5, 100),
  ('20000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000004', 'LT-LEITE-2', current_date + 60, 100),
  ('20000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000004', 'LT-IOGURTE-1', current_date + 12, 30);

insert into public.returns (product_id, warehouse_id, quantity, reason, user_id) values
  ('20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000004', 3, 'Embalagem danificada', '10000000-0000-0000-0000-000000000003');
