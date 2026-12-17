import express from "express";
import cors from "cors";
import { Prisma } from "@prisma/client";

import authRoutes from "./routes/auth.routes.js";
import eventoRoutes from "./routes/evento.routes.js";
import pessoaRoutes from "./routes/pessoa.routes.js";
import gastoRoutes from "./routes/gasto.routes.js";
import divisaoRoutes from "./routes/divisao.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import meRoutes from "./routes/me.routes.js";
import pagamentoRoutes from "./routes/pagamento.routes.js";

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/auth", authRoutes);
app.use("/eventos", eventoRoutes);
app.use("/pessoas", pessoaRoutes);
app.use("/gastos", gastoRoutes);
app.use("/divisoes", divisaoRoutes);
app.use("/dashboard", dashboardRoutes);
app.use("/me", meRoutes);
app.use("/pagamentos", pagamentoRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Rota não encontrada" });
});

// Tratamento central de erros: sempre responde JSON, nunca HTML/stack trace
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) {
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
  return res.status(500).json({ error: "Erro interno do servidor" });
});

export default app;
