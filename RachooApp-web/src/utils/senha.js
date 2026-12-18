// Mesma regra da API: 8+ caracteres, com letra e número
export const REGRAS_SENHA = [
  { id: "tamanho", texto: "8 caracteres ou mais", ok: s => s.length >= 8 },
  { id: "letra", texto: "Uma letra", ok: s => /\p{L}/u.test(s) },
  { id: "numero", texto: "Um número", ok: s => /\d/.test(s) }
];

export const senhaValida = s => REGRAS_SENHA.every(r => r.ok(s)) && new TextEncoder().encode(s).length <= 72;

// 0 a 4: as regras obrigatórias + bônus por tamanho e por símbolo/maiúscula
export function forcaDaSenha(s) {
  if (!s) return 0;
  let pontos = REGRAS_SENHA.filter(r => r.ok(s)).length;
  if (pontos < 3) return Math.min(pontos, 1);
  if (s.length >= 12 || (/[^\p{L}\d]/u.test(s) && /\p{Lu}/u.test(s))) pontos++;
  return Math.min(pontos, 4); // 3 = boa, 4 = forte
}
