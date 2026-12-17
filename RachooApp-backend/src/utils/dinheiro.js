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

// Divide um total (em centavos) por percentuais expressos em centésimos de
// ponto percentual (12,5% -> 1250; a soma deve ser 10000). Usa só inteiros e
// distribui os centavos que sobram para as maiores frações (método do maior
// resto), garantindo que a soma das partes seja exatamente o total.
export function dividirPorPercentual(totalCentavos, centesimos) {
  const partes = centesimos.map((c, i) => ({
    i,
    valor: Math.floor((totalCentavos * c) / 10000),
    resto: (totalCentavos * c) % 10000
  }));

  let sobra = totalCentavos - partes.reduce((soma, p) => soma + p.valor, 0);
  [...partes]
    .sort((a, b) => b.resto - a.resto || a.i - b.i)
    .forEach(p => {
      if (sobra > 0) {
        p.valor += 1;
        sobra -= 1;
      }
    });

  return partes.map(p => p.valor);
}
