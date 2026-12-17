import { createHash, randomBytes } from "node:crypto";

// O token vai só no link do email; no banco fica apenas o hash dele.
export function gerarTokenDeVerificacao() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashDoToken(token) };
}

export function hashDoToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}
