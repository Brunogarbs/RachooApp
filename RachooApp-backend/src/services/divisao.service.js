import { prisma } from "../lib/prisma.js";
import { paraReais } from "../utils/dinheiro.js";
import { resumoComprovante } from "../utils/serializar.js";

function dadosPessoa(p) {
  return { id: p.id, nome: p.nome, pixTipo: p.pixTipo, pixChave: p.pixChave };
}

// Calcula, em centavos, quanto cada pessoa pagou de gastos, quanto consumiu
// e quanto já acertou em pagamentos entre pessoas.
// saldo > 0: tem a receber; saldo < 0: tem a pagar.
export function calcularSaldos(pessoas, gastos, pagamentos = []) {
  const mapa = new Map(
    pessoas.map(p => [p.id, { pessoa: p, pagou: 0, devia: 0, enviou: 0, recebeu: 0 }])
  );

  for (const gasto of gastos) {
    const pagador = mapa.get(gasto.pagoPorId);
    if (pagador) pagador.pagou += gasto.valorCentavos;

    for (const d of gasto.divisoes) {
      const participante = mapa.get(d.pessoaId);
      if (participante) participante.devia += d.valorCentavos;
    }
  }

  for (const pagamento of pagamentos) {
    const valor = pagamento.valorCentavos;
    const de = mapa.get(pagamento.deId);
    const para = mapa.get(pagamento.paraId);
    if (de) de.enviou += valor;
    if (para) para.recebeu += valor;
  }

  return [...mapa.values()].map(item => ({
    ...item,
    saldo: item.pagou - item.devia + item.enviou - item.recebeu
  }));
}

// Gera as transferências para zerar os saldos.
// Estratégia gulosa: o maior devedor paga o maior credor, o que reduz
// bastante o número de transferências.
export function gerarTransferencias(saldos) {
  const devedores = saldos
    .filter(s => s.saldo < 0)
    .map(s => ({ pessoa: s.pessoa, valor: -s.saldo }))
    .sort((a, b) => b.valor - a.valor);

  const credores = saldos
    .filter(s => s.saldo > 0)
    .map(s => ({ pessoa: s.pessoa, valor: s.saldo }))
    .sort((a, b) => b.valor - a.valor);

  const transferencias = [];
  let i = 0;
  let j = 0;

  while (i < devedores.length && j < credores.length) {
    const devedor = devedores[i];
    const credor = credores[j];
    const valor = Math.min(devedor.valor, credor.valor);

    transferencias.push({
      de: dadosPessoa(devedor.pessoa),
      para: dadosPessoa(credor.pessoa),
      valor: paraReais(valor)
    });

    devedor.valor -= valor;
    credor.valor -= valor;
    if (devedor.valor === 0) i++;
    if (credor.valor === 0) j++;
  }

  return transferencias;
}

const resumoPessoa = { select: { id: true, nome: true } };

export async function buscarDadosEvento(eventoId) {
  const [pessoas, gastos, pagamentos] = await Promise.all([
    prisma.pessoa.findMany({ where: { eventoId }, orderBy: { nome: "asc" } }),
    prisma.gasto.findMany({
      where: { eventoId },
      include: {
        pagoPor: resumoPessoa,
        divisoes: { include: { pessoa: resumoPessoa } },
        comprovantes: { ...resumoComprovante, orderBy: { createdAt: "asc" } }
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.pagamento.findMany({
      where: { eventoId },
      include: {
        de: resumoPessoa,
        para: resumoPessoa,
        comprovantes: { ...resumoComprovante, orderBy: { createdAt: "asc" } }
      },
      orderBy: { createdAt: "desc" }
    })
  ]);

  return { pessoas, gastos, pagamentos };
}

export async function calcularSaldosEvento(eventoId) {
  const { pessoas, gastos, pagamentos } = await buscarDadosEvento(eventoId);
  return calcularSaldos(pessoas, gastos, pagamentos);
}

export async function calcularDivisaoFinal(eventoId) {
  return gerarTransferencias(await calcularSaldosEvento(eventoId));
}
