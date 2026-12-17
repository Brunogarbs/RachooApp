import "dotenv/config";
import app from "./app.js";

if (!process.env.JWT_SECRET) {
  console.error("❌ JWT_SECRET não definido. Configure o arquivo .env (veja .env.example).");
  process.exit(1);
}

if (process.env.NODE_ENV === "production") {
  if (process.env.JWT_SECRET.length < 32) {
    console.error("❌ Em produção, JWT_SECRET precisa ter pelo menos 32 caracteres.");
    process.exit(1);
  }
  // Neon: a URL com pooler (PgBouncer) quebra as migrations do Prisma
  if (/-pooler\./.test(process.env.DATABASE_URL || "") && !/pgbouncer=true/.test(process.env.DATABASE_URL)) {
    console.warn("⚠️  DATABASE_URL usa o pooler do Neon: use a connection string direta (sem \"-pooler\").");
  }
  if (!process.env.CORS_ORIGIN) {
    console.warn("⚠️  CORS_ORIGIN não definido: a API aceita requisições de qualquer site.");
  }
}

const PORT = Number(process.env.PORT) || 3333;

app.listen(PORT, () => {
  console.log(`🚀 RachooApp API rodando na porta ${PORT}`);
});
