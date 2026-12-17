import { paraReais } from "../utils/dinheiro.js";
import { buscarDadosEvento, calcularSaldos, gerarTransferencias } from "./divisao.service.js";

export async function gerarDashboardEvento(eventoId) {
  const { pessoas, gastos } = await buscarDadosEvento(eventoId);
  const saldos = calcularSaldos(pessoas, gastos);
  const totalCentavos = saldos.reduce((soma, s) => soma + s.pagou, 0);

  return {
    resumo: {
      totalGasto: paraReais(totalCentavos),
      totalPessoas: pessoas.length,
      totalGastos: gastos.length
    },
    pessoas: saldos.map(s => ({
      id: s.pessoa.id,
      nome: s.pessoa.nome,
      pixTipo: s.pessoa.pixTipo,
      pixChave: s.pessoa.pixChave,
      pagou: paraReais(s.pagou),
      devia: paraReais(s.devia),
      saldo: paraReais(s.saldo)
    })),
    acertoFinal: gerarTransferencias(saldos),
    gastos
  };
}
