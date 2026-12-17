# RachooApp

App para dividir gastos de eventos (viagens, churrascos etc.) e calcular quem paga quem via PIX.

- `RachooApp-backend/`: API REST (Express 5 + Prisma + PostgreSQL + JWT)
- `RachooApp-web/`: frontend (React 19 + Vite + React Router)

## Como rodar

### 1. Banco de dados
Tenha um PostgreSQL rodando, por exemplo com Docker:

```bash
docker run -d --name rachoo-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=rachoo -p 5432:5432 postgres:16
```

### 2. API (porta 3333)

```bash
cd RachooApp-backend
cp .env.example .env   # ajuste DATABASE_URL e JWT_SECRET
npm install
npm run migrate        # aplica as migrations
npm run dev
```

Testes da lógica de divisão: `npm test`.

### 3. Web (porta 5173)

```bash
cd RachooApp-web
npm install
npm run dev
```

Se a API não estiver em `http://localhost:3333`, crie `RachooApp-web/.env` com `VITE_API_URL=...`.

## Publicar

### Opção 1: um servidor só, com Docker (mais simples)

Num servidor com Docker (VPS, Lightsail, DigitalOcean etc.):

```bash
git clone https://github.com/Brunogarbs/RachooApp.git && cd RachooApp
cp .env.example .env   # preencha POSTGRES_PASSWORD e JWT_SECRET (openssl rand -hex 32)
docker compose up -d --build
```

- O site fica em `http://SERVIDOR:8080`, e a API no mesmo endereço, em `/api` (proxy do Nginx). Por isso não precisa configurar CORS.
- As migrations rodam sozinhas quando a API sobe. Os dados do banco ficam no volume `dados`.
- **HTTPS:** coloque um proxy com TLS na frente (Caddy, Nginx com Certbot, ou Cloudflare) apontando para a porta 8080.
- Para atualizar: `git pull && docker compose up -d --build`.

### Opção 2: serviços gerenciados

- **Banco:** qualquer PostgreSQL gerenciado (Neon, Supabase, Render, Railway).
- **API** (Render, Railway, Fly.io…): use o `RachooApp-backend/Dockerfile`, ou build `npm ci` e start `npm run migrate && npm start`. Variáveis:
  - `DATABASE_URL`;
  - `JWT_SECRET` (32+ caracteres);
  - `NODE_ENV=production`;
  - `CORS_ORIGIN=https://seu-site`;
  - `TRUST_PROXY=1`.
- **Web** (Vercel, Netlify…): pasta `RachooApp-web`, build `npm run build`, saída `dist`, com a variável `VITE_API_URL=https://sua-api`. O redirecionamento das rotas do React já está configurado (`vercel.json` e `public/_redirects`).

## Endpoints

Todos, exceto `/auth/*` e `/health`, exigem `Authorization: Bearer <token>`.

**Permissões:** o dono do evento pode tudo. Uma pessoa adicionada ao evento cujo email tem conta no app vira **participante**: vê o evento em `GET /eventos`, acessa o dashboard e o acerto (somente leitura) e pode registrar ou desfazer pagamentos em que ela paga ou recebe.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/register` | `{ nome, email, senha }` → `{ token, user }` |
| POST | `/auth/login` | `{ email, senha }` → `{ token, user }` |
| GET | `/me` | Usuário logado |
| GET/POST | `/eventos` | Listar (próprios e como participante, com `papel`) / criar `{ nome }` |
| GET/PUT/DELETE | `/eventos/:id` | Detalhar / renomear / excluir (cascata) |
| POST | `/pessoas` | `{ nome, email, eventoId, pixTipo?, pixChave? }` |
| GET | `/pessoas/evento/:eventoId` | Pessoas do evento |
| PUT/DELETE | `/pessoas/:id` | Editar / remover (bloqueado se tiver gastos/pagamentos ou for o criador) |
| PUT | `/pessoas/:id/pix` | `{ pixTipo, pixChave }` |
| POST | `/gastos` | `{ descricao, valor, pagoPorId, eventoId, tipoDivisao?, ... }` (veja abaixo) |
| GET | `/gastos/evento/:eventoId` | Gastos do evento |
| PUT | `/gastos/:id` | Editar gasto: mesmo corpo do POST (sem `eventoId`); substitui a divisão inteira |
| DELETE | `/gastos/:id` | Excluir gasto |
| GET | `/divisoes/evento/:eventoId` | Transferências pendentes do acerto final (dono e participantes) |
| GET | `/dashboard/evento/:eventoId` | Resumo, saldos, acerto, pagamentos e gastos (dono e participantes) |
| POST | `/pagamentos` | Registrar pagamento `{ eventoId, deId, paraId, valor }` (não pode passar do pendente) |
| DELETE | `/pagamentos/:id` | Desfazer pagamento |

Valores em dinheiro são guardados no banco em **centavos** (`valorCentavos`, inteiro); a API recebe e devolve `valor` em reais.

`pixTipo`: `CPF`, `EMAIL`, `TELEFONE` ou `CHAVE_ALEATORIA`.

### Divisão de gastos (`tipoDivisao`)

| Tipo | Campos | Regra |
|---|---|---|
| `igual` (padrão) | `pessoasIds: [id, ...]` | Divide igualmente; centavos que sobram vão para as primeiras pessoas |
| `valores` | `divisoes: [{ pessoaId, valor }]` | A soma precisa ser igual ao valor do gasto |
| `porcentagem` | `divisoes: [{ pessoaId, percentual }]` | A soma precisa ser 100% (aceita até 2 casas decimais) |
