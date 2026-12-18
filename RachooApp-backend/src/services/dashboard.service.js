import { prisma } from "../lib/prisma.js";
import { paraReais } from "../utils/dinheiro.js";
import { serializarGasto, serializarPagamento } from "../utils/serializar.js";
import { buscarDadosEvento, calcularSaldos, gerarTransferencias } from "./divisao.service.js";

// dono: o organizador também recebe email, vínculo de conta e link de convite de cada pessoa
export async function gerarDashboardEvento(eventoId, { dono = false } = {}) {
  const { pessoas, gastos, pagamentos } = await buscarDadosEvento(eventoId);
  const saldos = calcularSaldos(pessoas, gastos, pagamentos);
  const totalCentavos = saldos.reduce((soma, s) => soma + s.pagou, 0);
  // Links de convite por pessoa: só o organizador vê
  const links = dono ? new Map((await prisma.pessoa.findMany({
    where: { eventoId, conviteToken: { not: null } },
    select: { id: true, conviteToken: true }
  })).map(p => [p.id, p.conviteToken])) : null;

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
      ...(dono && { email: s.pessoa.email, temConta: Boolean(s.pessoa.userId), linkConvite: s.pessoa.userId ? null : links.get(s.pessoa.id) ?? null }),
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
