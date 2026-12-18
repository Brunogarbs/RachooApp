import { paraReais } from "../utils/dinheiro.js";
import { serializarGasto, serializarPagamento } from "../utils/serializar.js";
import { buscarDadosEvento, calcularSaldos, gerarTransferencias } from "./divisao.service.js";

// dono: o organizador também recebe email e vínculo de conta de cada pessoa
export async function gerarDashboardEvento(eventoId, { dono = false } = {}) {
  const { pessoas, gastos, pagamentos } = await buscarDadosEvento(eventoId);
  const saldos = calcularSaldos(pessoas, gastos, pagamentos);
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
      temEmail: Boolean(s.pessoa.email),
      ...(dono && { email: s.pessoa.email, temConta: Boolean(s.pessoa.userId) }),
      pagou: paraReais(s.pagou),
      devia: paraReais(s.devia),
      enviou: paraReais(s.enviou),
      recebeu: paraReais(s.recebeu),
      saldo: paraReais(s.saldo)
    })),
    acertoFinal: gerarTransferencias(saldos),
    pagamentos: pagamentos.map(serializarPagamento),
    gastos: gastos.map(serializarGasto)
  };
}
