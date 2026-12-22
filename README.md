# StockFlow

Aplicação web para gestão de stock, armazéns e movimentos de inventário, com interface adaptada a desktop e dispositivos móveis.

## Funcionalidades

- dashboard com indicadores de inventário;
- catálogo e detalhe de produtos;
- criação de produtos com controlo por perfil;
- hierarquia de armazéns e localizações;
- registo e consulta de movimentos;
- devoluções e alertas;
- leitura de códigos de barras e QR Code;
- autenticação e perfis de utilizador;
- fila local em IndexedDB para apoiar operações offline e sincronização posterior.

## Tecnologias

- React 19 e TypeScript;
- Vite;
- Tailwind CSS;
- Supabase: PostgreSQL e autenticação;
- TanStack Query;
- Dexie/IndexedDB;
- Recharts;
- `react-zxing`.

## Execução local

```bash
cp .env.example .env
npm install
npm run dev
```

Preenche em `.env` o URL e a chave pública `anon` do projeto Supabase. Para usar uma base de dados local com dados de exemplo, ver [docs/database.md](docs/database.md). A aplicação fica disponível no endereço apresentado pelo Vite.

## Verificações

```bash
npm run lint
npm run build
npm run test:db   # permissões da base de dados; requer Docker e npm run db:start
```

## Estrutura principal

```text
src/
├── components/   # componentes de interface e domínio
├── hooks/        # acesso a dados, autenticação e operações
├── lib/          # Supabase, IndexedDB e sincronização
├── pages/        # páginas da aplicação
├── types/        # tipos TypeScript
└── utils/        # formatação e utilitários
```

## Estado do projeto

O repositório representa um protótipo académico. Todas as páginas usam os dados do Supabase. Sem ligação, o scanner consulta a cópia guardada no dispositivo e os movimentos ficam numa fila, enviada quando a ligação volta. Os que o servidor recusar (por exemplo, por falta de stock) aparecem no cabeçalho para repetir ou descartar.

Limitações: a aplicação tem de estar já aberta para funcionar sem ligação, e ainda não há ecrã para transferências, ajustes de stock e gestão de lotes. As permissões de cada perfil são aplicadas na base de dados e cobertas por testes.
