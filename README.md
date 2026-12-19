# Rachoo App

**Racha a conta. Acerta no PIX.** App para dividir gastos de eventos (viagens, churrascos etc.) e calcular quem paga quem via PIX.

Site: rachooapp.com.br · Instagram: [@rachooapp](https://instagram.com/rachooapp)

## Identidade

| Cor | HEX | Uso |
| --- | --- | --- |
| Azul principal | `#2340D8` | Marca, botões, links |
| Dourado | `#F5BE45` | Destaques (elo do símbolo, etiquetas, moedas) |
| Branco | `#FFFFFF` | Fundos |
| Azul escuro | `#0F172A` | Tema escuro |

- **Bricolage Grotesque**: logo e títulos. **Inter**: interface, textos e valores.
- Símbolo (dois elos) em `RachooApp-web/src/utils/simbolo.js`, usado pelo componente `Marca`. Ícones do app e favicon em `RachooApp-web/public/`.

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

Se a API não estiver em `http://localhost:3333`, crie `RachooApp-web/.env` com `API_URL=...`.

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
- Nesta opção não há envio de email: o link de confirmação de cada conta nova aparece em `docker compose logs api`. Defina `APP_URL` no `.env` com o endereço público do site.

### Opção 2: Neon + Render + Vercel (sem servidor próprio)

Siga nesta ordem: cada passo usa uma URL do anterior.

**1. Banco no [Neon](https://neon.tech)**
1. Crie um projeto (região perto dos usuários, ex.: São Paulo `sa-east-1`, se disponível).
2. Em *Connect*, **desligue "Connection pooling"** e copie a connection string. Ela fica assim: `postgresql://usuario:senha@ep-xxx.sa-east-1.aws.neon.tech/neondb?sslmode=require`, **sem** `-pooler` no host, porque as migrations do Prisma não funcionam pelo pooler.

**2. API no [Render](https://render.com)**
1. *New → Blueprint* e escolha este repositório. O `render.yaml` cria o serviço `rachoo-api` com build, start, health check, um `JWT_SECRET` e um `EMAIL_SEGREDO` gerados automaticamente.
2. Preencha as variáveis que ele pedir:
   - `DATABASE_URL`: a string do Neon do passo 1;
   - `CORS_ORIGIN` e `APP_URL`: deixe `https://example.com` por enquanto e troque no passo 4.
3. Espere o deploy e copie a URL do serviço, ex.: `https://rachoo-api.onrender.com`. Abra `/health` nela: deve mostrar `{"status":"ok"}`.

**3. Site na [Vercel](https://vercel.com)**
1. *Add New → Project* e importe este repositório.
2. **Root Directory:** `RachooApp-web`. O framework (Vite) é detectado sozinho.
3. Em *Environment Variables*, adicione (marque Production e Preview):

   | Variável | O que colocar |
   |---|---|
   | `API_URL` | a URL do Render do passo 2, ex.: `https://rachoo-api.onrender.com` |
   | `EMAIL_SEGREDO` | o valor de `EMAIL_SEGREDO` do Render (*Environment*) |
   | `EMAIL_USUARIO` | o Gmail que envia os emails de confirmação |
   | `EMAIL_SENHA` | uma [senha de app do Google](https://myaccount.google.com/apppasswords) desse Gmail (precisa da verificação em 2 etapas ligada) |

4. *Deploy*. Copie a URL do site, ex.: `https://rachoo.vercel.app`.

**4. Ligar os dois**
1. No Render, troque `CORS_ORIGIN` e `APP_URL` pela URL da Vercel (em `CORS_ORIGIN`, para mais de um domínio, separe por vírgula) e salve; o Render reinicia a API.
2. Abra o site, crie sua conta e confirme pelo link que chega no email (olhe também o spam).

**Se o email de confirmação não chegar**, veja em *Logs* no Render a linha "O site respondeu …":
- **401:** `EMAIL_SEGREDO` diferente nos dois lados. Corrija na Vercel e refaça o deploy.
- **422:** o Gmail recusou. Confira `EMAIL_USUARIO` e `EMAIL_SENHA` na Vercel.
- **404, 307 ou 308:** `APP_URL` não é o endereço final do site.

**Observações**
- No plano grátis, o Render "dorme" depois de ~15 min sem uso; o primeiro acesso leva até 1 minuto (o login mostra um aviso).
- Os deploys de *preview* da Vercel têm outros domínios e serão bloqueados pelo CORS, a menos que você os inclua em `CORS_ORIGIN`.
- **Ao trocar `API_URL`, refaça o deploy na Vercel**, porque a variável é embutida no build.
- Novas migrations rodam sozinhas a cada deploy da API (no start).
- Contas criadas antes da confirmação por email já valem como confirmadas.

## SEO

- `npm run build` gera o site e, em seguida, **pré-renderiza** as páginas públicas (`/`, `/termos`, `/privacidade`) com o próprio React (`src/prerender.jsx` + `scripts/prerender.mjs`). Cada uma sai com título, descrição, endereço canônico e Open Graph. A página inicial também leva dados estruturados (app, organização e perguntas frequentes, de `src/utils/perguntas.js`).
- As telas do app usam o `app.html`, sem conteúdo e com `noindex`. O `robots.txt` deixa de fora eventos, conta, login e links de convite. O `sitemap.xml` é gerado no build.
- O endereço oficial é `https://rachooapp.com.br`: o `vercel.json` redireciona o www e o `rachoo-app.vercel.app` para ele.
- A imagem de compartilhamento fica em `public/og-imagem.png` (1200×630).
- Depois do deploy, cadastre o domínio no Google Search Console e envie `https://rachooapp.com.br/sitemap.xml`.

## Endpoints

Todos, exceto `/auth/*` e `/health`, exigem `Authorization: Bearer <token>`.

**Permissões:** o dono do evento pode tudo. Uma pessoa adicionada ao evento cujo email tem conta no app vira **participante**: vê o evento em `GET /eventos`, acessa o dashboard e o acerto, **lança gastos** (edita e exclui os que lançou ou pagou) e registra ou desfaz pagamentos em que ela paga ou recebe.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/register` | `{ nome, email, senha, aceiteTermos: true }` → `{ email, emailEnviado }` e manda o link de confirmação. Senha: 8+ caracteres, com maiúscula, minúscula, número e caractere especial (senhas antigas continuam valendo). `aceiteTermos` (18+ e Termos) é obrigatório e a data fica em `termosAceitosEm` |
| POST | `/auth/login` | `{ email, senha }` → `{ token, user }`; `403` com `codigo: "email_nao_confirmado"` se faltar confirmar |
| POST | `/auth/confirmar-email` | `{ token, senha }` (token do link) → `{ token, user }` |
| POST | `/auth/reenviar-confirmacao` | `{ email }` → sempre `202` (no máximo 1 email por minuto por conta) |
| POST | `/auth/esqueci-senha` | `{ email }` → sempre `202`; manda link para criar senha nova (vale 1h) |
| POST | `/auth/google` | `{ credencial, convite?, aceiteTermos }` (ID token do botão do Google) → `{ token, user, novo }`. Cria a conta já confirmada ou entra na conta com o mesmo email. Para conta nova, `aceiteTermos: true` é obrigatório (o site mostra o aviso junto do botão) |
| POST | `/auth/redefinir-senha` | `{ token, senha }` → `{ token, user }` (também confirma o email) |
| GET | `/me/buscar-usuario?email=` | `{ cadastrado, nome? }`: se o email já tem conta confirmada |
| GET | `/convites/:codigo` | Público: `{ evento, organizador, pessoa }` do link de convite (`pessoa` no link individual; já usado → 410) |
| GET | `/convites/:codigo/situacao` | `{ eventoId, jaParticipa, comoQuem, pessoa, vagas }` (vagas = pessoas sem conta, sem email e sem link individual; `pessoa` = nome e saldo no link individual) |
| POST | `/convites/:codigo/entrar` | `{ pessoaId? }`: entra como uma das vagas ou como pessoa nova; no link individual, assume a pessoa do convite → `{ eventoId }` |
| POST | `/eventos/:id/convite/novo` | Gera link de convite novo (o antigo para de funcionar) |
| POST | `/pessoas/:id/convite` | Reenvia o convite por email (1 por minuto) |
| POST | `/pessoas/:id/link-convite` | Organizador: link individual da pessoa sem conta → `{ token }` (`{ novo: true }` troca) |
| DELETE | `/pessoas/:id/link-convite` | Organizador: cancela o link individual |
| GET | `/me` | Usuário logado (inclui a chave PIX da conta) |
| PUT | `/me` | Trocar o nome `{ nome }` |
| PUT | `/me/pix` | Chave PIX da conta `{ pixTipo, pixChave }`: vale em todos os eventos da pessoa e entra no histórico de cada um |
| PUT | `/me/senha` | Trocar a senha `{ senhaAtual, novaSenha }` → `{ token, user }`: os outros aparelhos saem, este recebe um token novo |
| POST | `/me/sair-de-todos` | Invalida todos os tokens da conta (inclusive o atual) |
| DELETE | `/me` | Excluir a conta `{ senha }`: apaga os eventos que a pessoa organiza; nos outros ela fica sem conta vinculada |
| GET/POST | `/eventos` | Listar (próprios e como participante, com `papel`) / criar `{ nome, descricao?, icone? }` (quem cria entra como pessoa do evento) |
| POST | `/eventos/exemplos` | Cria 3 eventos de exemplo (só se o usuário ainda não organiza nenhum evento; senão `409`) |
| GET/PUT/DELETE | `/eventos/:id` | Detalhar / renomear / excluir (cascata) |
| POST | `/pessoas` | `{ nome, eventoId, email?, pixTipo?, pixChave?, enviarConvite? }`; com email, manda convite (resposta traz `conviteEnviado`) |
| GET | `/pessoas/evento/:eventoId` | Pessoas do evento |
| PUT/DELETE | `/pessoas/:id` | Editar / remover (bloqueado se tiver gastos/pagamentos ou for o criador) |
| PUT | `/pessoas/:id/pix` | `{ pixTipo, pixChave }` |
| POST | `/gastos` | `{ descricao, valor, pagoPorId, eventoId, categoria?, tipoDivisao?, ... }` (veja abaixo). `categoria`: comida, mercado, bebidas, transporte, hospedagem, lazer, contas, compras, saude ou outros. Organizador e participantes; grava `criadoPorId` |
| GET | `/gastos/evento/:eventoId` | Gastos do evento |
| PUT | `/gastos/:id` | Editar gasto: mesmo corpo do POST (sem `eventoId`); substitui a divisão inteira. Organizador, quem lançou ou quem pagou |
| DELETE | `/gastos/:id` | Excluir gasto (organizador, quem lançou ou quem pagou) |
| GET | `/divisoes/evento/:eventoId` | Transferências pendentes do acerto final (dono e participantes) |
| GET | `/dashboard/evento/:eventoId` | Resumo, saldos, acerto, pagamentos e gastos (dono e participantes) |
| POST | `/pagamentos` | Registrar pagamento `{ eventoId, deId, paraId, valor }` (não pode passar do pendente) |
| DELETE | `/pagamentos/:id` | Desfazer pagamento |
| GET/PUT | `/pessoas/meus-dados/:eventoId` | Quem participa vê e edita o próprio nome no evento; o PIX enviado aqui vira o PIX da conta |
| POST | `/pessoas/:id/lembrete` | Lembrete de pagamento por email (organizador ou quem tem a receber; 1 por hora) |
| GET/PUT/DELETE | `/eventos/:id/foto` | Foto do evento (PUT com a imagem no corpo, até 1 MB; só o organizador muda) |
| GET | `/eventos/:id/historico?antes=` | Histórico do evento (quem lançou, editou ou excluiu gastos, pagamentos, pessoas, troca de PIX), 30 por página do mais novo ao mais antigo; `antes` = id do último item. Qualquer pessoa do evento vê |
| GET | `/me/dados` | Baixar meus dados (LGPD): JSON só com os dados da própria conta (seus eventos, sua parte nos gastos, seus pagamentos, sua chave PIX, tipo das suas ações). Nomes, emails e PIX de outras pessoas não entram; nem hash de senha, tokens ou arquivos de comprovante |
| GET | `/push/chave` | Chave pública VAPID para o navegador se inscrever no push |
| POST/DELETE | `/push/inscrever` | Liga (corpo: o `PushSubscription` do navegador) ou desliga (`{ endpoint }`) as notificações deste aparelho. Só aceita serviços de push conhecidos (Google, Mozilla, Apple, Microsoft) |
| POST | `/comprovantes?gastoId=` ou `?pagamentoId=` | Anexar comprovante: o corpo é o arquivo (JPG, PNG, WEBP ou PDF, até 3 MB, até 5 por item); header opcional `x-nome-arquivo` |
| GET | `/comprovantes/:id` | Baixar o arquivo (qualquer pessoa do evento) |
| DELETE | `/comprovantes/:id` | Apagar comprovante |

### Login com Google

1. No [Google Cloud Console](https://console.cloud.google.com/): APIs e serviços → Credenciais → Criar ID do cliente OAuth → Aplicativo da Web. Em "Origens JavaScript autorizadas", coloque o endereço do site (ex.: `https://rachoo-app.vercel.app`) e, para testar local, `http://localhost:5173`.
2. Coloque o Client ID (termina em `.apps.googleusercontent.com`, é público) como `GOOGLE_CLIENT_ID` no **Render** (a API confere os tokens) e na **Vercel** (o build mostra o botão). Refaça o deploy dos dois.

Sem `GOOGLE_CLIENT_ID`, o botão não aparece e `/auth/google` responde `503`. Quem entra só pelo Google não tem senha: pode criar uma pelo link de "esqueci minha senha" e, para excluir a conta, confirma entrando de novo pelo Google.

### App (PWA) e notificações

O site pode ser instalado na tela inicial (manifest + `sw.js`). No iPhone, só recebe notificações quem adicionou à Tela de Início (Safari > Compartilhar > Adicionar à Tela de Início). As notificações saem quando alguém lança um gasto (para os outros do evento), registra um pagamento (para a outra ponta), manda lembrete, ou troca a chave PIX de outra pessoa (para a dona da chave).

As chaves VAPID são geradas pela própria API no primeiro uso e guardadas no banco (tabela `Configuracao`); não precisa configurar nada. Para usar chaves próprias, defina `VAPID_PUBLICA` e `VAPID_PRIVADA`. `PUSH_HOSTS_EXTRA` (ex.: `localhost:9443`) libera outro serviço de push, só para testes.

### Privacidade e relatório de erros

- Páginas públicas `/termos` e `/privacidade`. Defina `CONTATO_EMAIL` na Vercel para o email de contato aparecer nelas (canal para pedidos da LGPD).
- Relatório de erros com Sentry, opcional: `SENTRY_DSN` no Render (API) e `SENTRY_DSN_WEB` na Vercel (site). Sem eles, nada é enviado. Os relatórios não levam cabeçalhos, corpo das requisições, query (links de senha têm token), email nem logs do console.

### Segurança

- **Sessões:** o token (JWT HS256, 7 dias) leva a versão da sessão da conta. Trocar ou redefinir a senha, "sair de todos os aparelhos" e excluir a conta invalidam os tokens antigos na hora.
- **Limites de uso** (`429` ao passar): login/cadastro/recuperação 20 a cada 15 min por IP; 600 requisições a cada 5 min por IP no geral; conferir a senha logado (trocar senha, excluir conta) 10 a cada 15 min; busca de conta por email 60 a cada 15 min; emails para outras pessoas (convites e lembretes) 40 por hora por conta. `RATE_LIMIT_FATOR` multiplica todos (use só em testes locais).
- **Site:** o `vercel.json` manda CSP, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` e afins. A CSP libera o script inline do tema pelo hash e a API em `connect-src`; o `npm run build` confere os dois e falha se ficarem desatualizados (por exemplo, ao mudar o endereço da API ou o script do `index.html`).

Valores em dinheiro são guardados no banco em **centavos** (`valorCentavos`, inteiro); a API recebe e devolve `valor` em reais.

`pixTipo`: `CPF`, `CNPJ` (inclusive o alfanumérico), `EMAIL`, `TELEFONE` ou `CHAVE_ALEATORIA`. A chave pode vir com ou sem máscara; a API guarda só os caracteres.

### Divisão de gastos (`tipoDivisao`)

| Tipo | Campos | Regra |
|---|---|---|
| `igual` (padrão) | `pessoasIds: [id, ...]` | Divide igualmente; centavos que sobram vão para as primeiras pessoas |
| `valores` | `divisoes: [{ pessoaId, valor }]` | A soma precisa ser igual ao valor do gasto |
| `porcentagem` | `divisoes: [{ pessoaId, percentual }]` | A soma precisa ser 100% (aceita até 2 casas decimais) |
