import express from "express";
import cors from "cors";
import helmet from "helmet";
import { Prisma } from "@prisma/client";
import { HttpError } from "./utils/http.js";

import authRoutes from "./routes/auth.routes.js";
import eventoRoutes from "./routes/evento.routes.js";
import pessoaRoutes from "./routes/pessoa.routes.js";
import gastoRoutes from "./routes/gasto.routes.js";
import divisaoRoutes from "./routes/divisao.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import meRoutes from "./routes/me.routes.js";
import pagamentoRoutes from "./routes/pagamento.routes.js";
import conviteRoutes from "./routes/convite.routes.js";
import comprovanteRoutes from "./routes/comprovante.routes.js";
import pushRoutes from "./routes/push.routes.js";
import { limiteAuth, limiteGeral } from "./middlewares/limites.js";
import { capturarErro } from "./lib/monitor.js";

const app = express();

// Atrás de um proxy/load balancer (Render, Railway, Nginx...), defina
// TRUST_PROXY=1 para o rate limit enxergar o IP real do cliente
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
}

app.use(helmet());
const origens = (process.env.CORS_ORIGIN || "").split(",").map(o => o.trim()).filter(Boolean);
app.use(cors({ origin: origens.length ? origens : "*" }));
app.use(express.json({ limit: "100kb" }));

app.use(limiteGeral);

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/auth", limiteAuth, authRoutes);
app.use("/eventos", eventoRoutes);
app.use("/pessoas", pessoaRoutes);
app.use("/gastos", gastoRoutes);
app.use("/divisoes", divisaoRoutes);
app.use("/dashboard", dashboardRoutes);
app.use("/me", meRoutes);
app.use("/pagamentos", pagamentoRoutes);
app.use("/convites", conviteRoutes);
app.use("/comprovantes", comprovanteRoutes);
app.use("/push", pushRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Rota não encontrada" });
});

// Tratamento central de erros: sempre responde JSON, nunca HTML/stack trace
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "JSON inválido" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Requisição grande demais" });
  }
  // Erros previstos pelo código (inclusive 503 "não configurado")
  if (err instanceof HttpError || (err.status && err.status < 500)) {
    return res.status(err.status).json({ error: err.message });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Registro já existe" });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ error: "Registro não encontrado" });
    }
  }

  console.error(err);
  capturarErro(err, req);
  return res.status(500).json({ error: "Erro interno do servidor" });
});

export default app;
