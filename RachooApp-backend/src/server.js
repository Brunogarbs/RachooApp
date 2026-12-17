import "dotenv/config";
import app from "./app.js";

if (!process.env.JWT_SECRET) {
  console.error("❌ JWT_SECRET não definido. Configure o arquivo .env (veja .env.example).");
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 3333;

app.listen(PORT, () => {
  console.log(`🚀 RachooApp API rodando na porta ${PORT}`);
});
