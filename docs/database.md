# Base de dados

O schema é gerido por migrações em [`supabase/migrations`](../supabase/migrations). É aí que se faz qualquer alteração: não executar SQL solto no painel do Supabase.

## Desenvolvimento local

Requer Docker em execução.

```bash
npm install
npm run db:start    # base de dados, autenticação e API locais
npm run db:reset    # repor tudo: migrações + dados de exemplo
npm run test:db     # testes de permissões
```

O `db:start` mostra o URL e a chave pública a colocar em `.env`. As contas de exemplo estão no início de [`seed.sql`](../supabase/seed.sql).

Para alterar o schema, criar uma migração com `npx supabase migration new <nome>`. Não editar migrações já aplicadas num projeto real.

## Permissões

| Ação | Admin | Gestor | Caixa | Auditor |
| --- | :---: | :---: | :---: | :---: |
| Consultar stock, movimentos e alertas | ✓ | ✓ | ✓ | ✓ |
| Registar entradas e saídas | ✓ | ✓ | ✓ | |
| Transferir e ajustar stock | ✓ | ✓ | | |
| Criar devoluções | ✓ | ✓ | ✓ | |
| Resolver devoluções | ✓ | ✓ | | |
| Gerir produtos, armazéns e lotes | ✓ | ✓ | | |
| Aprovar contas e atribuir papéis | ✓ | | | |

- Uma conta nova fica **inativa** e sem acesso a dados até um admin a aprovar. O papel nunca vem do pedido de registo.
- O stock só muda através de `create_movement()` e `resolve_return()`. Ambas validam o papel, usam o utilizador da sessão e escrevem no registo de auditoria.
- A aplicação envia os movimentos por `create_movement_once()`, com um identificador gerado no dispositivo: reenviar o mesmo movimento não altera o stock duas vezes.
- Sem sessão iniciada não há acesso a nada.

Cada regra está coberta em [`permissions.test.sql`](../supabase/tests/permissions.test.sql), que corre na CI.

## Projeto no Supabase

Num projeto **novo**:

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push
```

Num projeto **já criado com o SQL antigo**, fazer primeiro uma cópia de segurança e marcar o schema inicial como aplicado, para que só a correção das permissões seja executada:

```bash
npx supabase migration repair --status applied 20261222100000
npx supabase db push
```

Publicar a aplicação na mesma altura: as funções `create_movement` e `resolve_return` deixaram de aceitar `p_user_id`.
Rever também os papéis existentes em `profiles`, porque a versão antiga permitia que qualquer conta se tornasse admin.

### Primeiro admin

Como as contas nascem inativas, o primeiro admin é ativado no SQL Editor do Supabase, depois de se registar:

```sql
update public.profiles set role = 'admin', active = true where email = 'o-teu-email';
```
