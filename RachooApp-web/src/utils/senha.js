// Mesma regra da API: 8+ caracteres, com maiúscula, minúscula, número e
// caractere especial
export const REGRAS_SENHA = [
  { id: "tamanho", texto: "8 caracteres ou mais", ok: s => s.length >= 8 },
  { id: "maiuscula", texto: "Uma maiúscula", ok: s => /\p{Lu}/u.test(s) },
  { id: "minuscula", texto: "Uma minúscula", ok: s => /\p{Ll}/u.test(s) },
  { id: "numero", texto: "Um número", ok: s => /\p{N}/u.test(s) },
  { id: "especial", texto: "Um caractere especial (! @ # $…)", ok: s => /[^\p{L}\p{N}\s]/u.test(s) }
];

export const senhaValida = s => REGRAS_SENHA.every(r => r.ok(s)) && new TextEncoder().encode(s).length <= 72;

// 0 a 4: 1 e 2 enquanto falta regra; 3 = todas cumpridas; 4 = e 12+ caracteres
export function forcaDaSenha(s) {
  if (!s) return 0;
  const cumpridas = REGRAS_SENHA.filter(r => r.ok(s)).length;
  if (cumpridas < REGRAS_SENHA.length) return cumpridas >= 3 ? 2 : 1;
  return s.length >= 12 ? 4 : 3;
}
