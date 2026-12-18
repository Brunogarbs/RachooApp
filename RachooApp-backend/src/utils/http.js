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

// Senha forte: 8+ caracteres, com maiúscula, minúscula, número e caractere
// especial (bcrypt só usa 72 bytes). Vale para senhas novas: as antigas continuam entrando.
export function erroSenha(senha) {
  if (typeof senha !== "string" || senha.length < 8) return "A senha deve ter pelo menos 8 caracteres";
  if (Buffer.byteLength(senha) > 72) return "A senha pode ter no máximo 72 caracteres";
  const faltando = [
    [/\p{Lu}/u, "letra maiúscula"],
    [/\p{Ll}/u, "letra minúscula"],
    [/\p{N}/u, "número"],
    [/[^\p{L}\p{N}\s]/u, "caractere especial (ex.: ! @ # $)"]
  ].filter(([regra]) => !regra.test(senha)).map(([, nome]) => nome);
  if (faltando.length) {
    const lista = faltando.length > 1 ? `${faltando.slice(0, -1).join(", ")} e ${faltando.at(-1)}` : faltando[0];
    return `A senha precisa ter ${lista}`;
  }
  return null;
}
