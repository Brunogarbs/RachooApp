// Erro com status HTTP, tratado pelo errorHandler em app.js
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function texto(valor) {
  return typeof valor === "string" ? valor.trim() : "";
}

export function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function normalizarEmail(email) {
  return texto(email).toLowerCase();
}

// Filtro Prisma para comparar emails sem diferenciar maiúsculas/minúsculas
// (contas antigas podem ter sido salvas com letras maiúsculas).
export function filtroEmail(email) {
  return { equals: email, mode: "insensitive" };
}

export function formatarCentavos(centavos) {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

// Senha forte: 8+ caracteres, com letra e número (bcrypt só usa 72 bytes)
export function erroSenha(senha) {
  if (typeof senha !== "string" || senha.length < 8) return "A senha deve ter pelo menos 8 caracteres";
  if (Buffer.byteLength(senha) > 72) return "A senha pode ter no máximo 72 caracteres";
  if (!/\p{L}/u.test(senha) || !/\d/.test(senha)) return "A senha precisa ter letras e números";
  return null;
}
