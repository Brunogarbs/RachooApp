import { prisma } from "../lib/prisma.js";
import { paraCentavos, paraReais } from "../utils/dinheiro.js";

function dadosPessoa(p) {
  return { id: p.id, nome: p.nome, pixTipo: p.pixTipo, pixChave: p.pixChave };
}

// Calcula, em centavos, quanto cada pessoa pagou e quanto consumiu
export function calcularSaldos(pessoas, gastos) {
  const mapa = new Map(
    pessoas.map(p => [p.id, { pessoa: p, pagou: 0, devia: 0 }])
  );

  for (const gasto of gastos) {
    const pagador = mapa.get(gasto.pagoPorId);
    if (pagador) pagador.pagou += paraCentavos(gasto.valor);

    for (const d of gasto.divisoes) {
      const participante = mapa.get(d.pessoaId);
      if (participante) participante.devia += paraCentavos(d.valor);
    }
  }

  return [...mapa.values()].map(item => ({
    ...item,
    saldo: item.pagou - item.devia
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

export async function buscarDadosEvento(eventoId) {
  const [pessoas, gastos] = await Promise.all([
    prisma.pessoa.findMany({ where: { eventoId }, orderBy: { nome: "asc" } }),
    prisma.gasto.findMany({
      where: { eventoId },
      include: { pagoPor: true, divisoes: { include: { pessoa: true } } },
      orderBy: { createdAt: "desc" }
    })
  ]);

  return { pessoas, gastos };
}

export async function calcularDivisaoFinal(eventoId) {
  const { pessoas, gastos } = await buscarDadosEvento(eventoId);
  return gerarTransferencias(calcularSaldos(pessoas, gastos));
}
