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

Preenche em `.env` o URL e a chave pública `anon` do projeto Supabase. A aplicação fica disponível no endereço apresentado pelo Vite.

## Verificações

```bash
npm run lint
npm run build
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

O repositório representa um protótipo académico. Algumas páginas ainda usam dados de demonstração enquanto outras já comunicam com o Supabase. A utilização com dados reais exige concluir essa integração, rever as políticas RLS, tratar conflitos de sincronização offline e validar as permissões atribuídas a cada perfil.
