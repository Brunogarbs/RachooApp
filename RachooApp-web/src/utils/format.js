const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarReais(valor) {
  return brl.format(Number(valor) || 0);
}
