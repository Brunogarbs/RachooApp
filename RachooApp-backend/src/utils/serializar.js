import { paraReais } from "./dinheiro.js";

// O banco guarda dinheiro em centavos (valorCentavos); a API continua
// expondo "valor" em reais. Toda a conversão de saída passa por aqui.
function comValor({ valorCentavos, ...resto }) {
  return { ...resto, valor: paraReais(valorCentavos) };
}

export function serializarGasto(gasto) {
  const saida = comValor(gasto);
  if (gasto.divisoes) saida.divisoes = gasto.divisoes.map(comValor);
  return saida;
}

export const serializarPagamento = comValor;

// Dados do comprovante sem o arquivo (o arquivo vem por GET /comprovantes/:id)
export const resumoComprovante = { select: { id: true, nome: true, tipo: true, tamanho: true, createdAt: true } };
