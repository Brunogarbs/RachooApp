import { dividirCentavos, dividirPorPercentual, paraCentavos, paraReais } from "../utils/dinheiro.js";
import { formatarCentavos } from "../utils/http.js";

export const TIPOS_DIVISAO = ["igual", "valores", "porcentagem"];

// Monta as divisões de um gasto a partir do corpo da requisição.
//   igual:       { pessoasIds: [id, ...] }
//   valores:     { divisoes: [{ pessoaId, valor }] }       (soma = total)
//   porcentagem: { divisoes: [{ pessoaId, percentual }] }  (soma = 100)
// Retorna { erro } ou { divisoes: [{ pessoaId, valor, percentual }] } (valores em reais).
export function montarDivisoes(totalCentavos, tipoDivisao, body) {
  if (!TIPOS_DIVISAO.includes(tipoDivisao)) {
    return { erro: `Tipo de divisão inválido. Use: ${TIPOS_DIVISAO.join(", ")}` };
  }

  if (tipoDivisao === "igual") {
    const ids = Array.isArray(body.pessoasIds) ? [...new Set(body.pessoasIds.map(String))] : [];
    if (!ids.length) {
      return { erro: "Selecione ao menos uma pessoa para dividir o gasto" };
    }
    const partes = dividirCentavos(totalCentavos, ids.length);
    return {
      divisoes: ids.map((pessoaId, i) => ({ pessoaId, valor: paraReais(partes[i]), percentual: null }))
    };
  }

  const itens = Array.isArray(body.divisoes) ? body.divisoes : [];
  if (!itens.length) {
    return { erro: "Informe como o gasto será dividido" };
  }

  const ids = itens.map(d => String(d?.pessoaId ?? ""));
  if (ids.some(id => !id) || new Set(ids).size !== ids.length) {
    return { erro: "Cada pessoa deve aparecer uma única vez na divisão" };
  }

  if (tipoDivisao === "valores") {
    const centavos = itens.map(d => paraCentavos(d.valor));
    if (centavos.some(c => !Number.isFinite(c) || c <= 0)) {
      return { erro: "Cada valor da divisão deve ser maior que zero" };
    }
    const soma = centavos.reduce((a, b) => a + b, 0);
    if (soma !== totalCentavos) {
      return {
        erro: `A soma da divisão (${formatarCentavos(soma)}) deve ser igual ao valor do gasto (${formatarCentavos(totalCentavos)})`
      };
    }
    return {
      divisoes: ids.map((pessoaId, i) => ({ pessoaId, valor: paraReais(centavos[i]), percentual: null }))
    };
  }

  // porcentagem
  const centesimos = itens.map(d => Math.round(Number(d.percentual) * 100));
  if (centesimos.some(c => !Number.isFinite(c) || c <= 0)) {
    return { erro: "Cada percentual deve ser maior que zero" };
  }
  const somaPct = centesimos.reduce((a, b) => a + b, 0);
  if (somaPct !== 10000) {
    return { erro: `A soma dos percentuais deve ser 100% (atual: ${(somaPct / 100).toLocaleString("pt-BR")}%)` };
  }
  const partes = dividirPorPercentual(totalCentavos, centesimos);
  if (partes.some(p => p === 0)) {
    return { erro: "Algum percentual é pequeno demais para este valor (resultaria em R$ 0,00)" };
  }
  return {
    divisoes: ids.map((pessoaId, i) => ({
      pessoaId,
      valor: paraReais(partes[i]),
      percentual: centesimos[i] / 100
    }))
  };
}
