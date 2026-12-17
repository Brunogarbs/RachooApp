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

## Endpoints

Todos, exceto `/auth/*` e `/health`, exigem `Authorization: Bearer <token>`. Só o dono do evento acessa os dados dele.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/register` | `{ nome, email, senha }` → `{ token, user }` |
| POST | `/auth/login` | `{ email, senha }` → `{ token, user }` |
| GET | `/me` | Usuário logado |
| GET/POST | `/eventos` | Listar / criar `{ nome }` |
| GET/PUT/DELETE | `/eventos/:id` | Detalhar / renomear / excluir (cascata) |
| POST | `/pessoas` | `{ nome, email, eventoId, pixTipo?, pixChave? }` |
| GET | `/pessoas/evento/:eventoId` | Pessoas do evento |
| PUT/DELETE | `/pessoas/:id` | Editar / remover (bloqueado se tiver gastos ou for o criador) |
| PUT | `/pessoas/:id/pix` | `{ pixTipo, pixChave }` |
| POST | `/gastos` | `{ descricao, valor, pagoPorId, eventoId, pessoasIds[] }` (divisão igual) |
| GET | `/gastos/evento/:eventoId` | Gastos do evento |
| DELETE | `/gastos/:id` | Excluir gasto |
| GET | `/divisoes/evento/:eventoId` | Transferências do acerto final |
| GET | `/dashboard/evento/:eventoId` | Resumo, saldos, acerto e gastos |

`pixTipo`: `CPF`, `EMAIL`, `TELEFONE` ou `CHAVE_ALEATORIA`.
