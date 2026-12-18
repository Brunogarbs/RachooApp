import { createHash, randomBytes } from "node:crypto";

// O token vai só no link do email; no banco fica apenas o hash dele.
export function gerarTokenDeVerificacao() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashDoToken(token) };
}

export function hashDoToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

// Código do link de convite de um evento
export function gerarCodigoConvite() {
  return randomBytes(9).toString("base64url");
}

// Token do link de convite de uma pessoa: mesmo formato do código do evento
// (o site trata os dois pela mesma rota /convite/<codigo>), mas mais longo
export function gerarTokenConvitePessoa() {
  return randomBytes(16).toString("base64url");
}

export function codigoConviteValido(codigo) {
  return typeof codigo === "string" && /^[A-Za-z0-9_-]{8,32}$/.test(codigo);
}
