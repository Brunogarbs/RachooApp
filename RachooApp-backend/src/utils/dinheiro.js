// Valores são guardados em reais (Float), mas todo cálculo é feito em
// centavos inteiros para evitar erros de ponto flutuante (ex.: 0.1 + 0.2).
export const paraCentavos = valor => Math.round(Number(valor) * 100);
export const paraReais = centavos => centavos / 100;

// Divide um total (em centavos) em `qtd` partes; os centavos que sobram
// vão para as primeiras partes. Ex.: 100 / 3 -> [34, 33, 33]
export function dividirCentavos(totalCentavos, qtd) {
  const base = Math.floor(totalCentavos / qtd);
  const resto = totalCentavos - base * qtd;
  return Array.from({ length: qtd }, (_, i) => base + (i < resto ? 1 : 0));
}
