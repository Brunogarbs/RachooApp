import { prisma } from "../lib/prisma.js";
import { montarDivisoes } from "./gasto.service.js";
import { paraCentavos } from "../utils/dinheiro.js";
import { gerarCodigoConvite } from "../utils/verificacao.js";

// Eventos de exemplo para conhecer o app. As outras pessoas são fictícias
// (emails @example.com): ninguém recebe nada nem é vinculado a uma conta.
// Gastos: { descricao, valor, pagou, entre? } (igual), { valores } ou { porcentagem }.
export const EXEMPLOS = [
  {
    nome: "Churrasco de sábado (exemplo)",
    pessoas: {
      ana: { nome: "Ana", pixTipo: "EMAIL", pixChave: "ana@example.com" },
      pedro: { nome: "Pedro" },
      julia: { nome: "Júlia" },
      rafa: { nome: "Rafa" }
    },
    gastos: [
      { descricao: "Carnes (picanha, linguiça, frango)", categoria: "mercado", valor: 286.4, pagou: "eu" },
      { descricao: "Cerveja e refri", categoria: "bebidas", valor: 142.9, pagou: "pedro", entre: ["eu", "pedro", "julia", "rafa"] },
      { descricao: "Carvão, gelo e pão de alho", categoria: "mercado", valor: 68.5, pagou: "ana" },
      { descricao: "Sobremesa", categoria: "comida", valor: 45, pagou: "julia" }
    ],
    pagamentos: [["rafa", "eu", 50]]
  },
  {
    nome: "Viagem para Floripa (exemplo)",
    pessoas: {
      ana: { nome: "Ana", pixTipo: "EMAIL", pixChave: "ana@example.com" },
      lucas: { nome: "Lucas" },
      bia: { nome: "Bia" }
    },
    gastos: [
      { descricao: "Airbnb (4 noites)", categoria: "hospedagem", valor: 1840, pagou: "eu" },
      { descricao: "Gasolina e pedágio", categoria: "transporte", valor: 412.6, pagou: "lucas" },
      { descricao: "Mercado da semana", categoria: "mercado", valor: 538.75, pagou: "ana" },
      { descricao: "Passeio de barco", categoria: "lazer", valor: 360, pagou: "bia", valores: { eu: 120, lucas: 120, bia: 120 } },
      { descricao: "Jantar de despedida", categoria: "comida", valor: 497.3, pagou: "eu" }
    ],
    pagamentos: []
  },
  {
    nome: "Apê 302: contas de casa (exemplo)",
    pessoas: {
      marina: { nome: "Marina" },
      thiago: { nome: "Thiago" }
    },
    gastos: [
      { descricao: "Aluguel", categoria: "contas", valor: 2400, pagou: "eu", porcentagem: { eu: 40, marina: 30, thiago: 30 } },
      { descricao: "Luz", categoria: "contas", valor: 187.32, pagou: "marina" },
      { descricao: "Internet", categoria: "contas", valor: 119.9, pagou: "thiago" },
      { descricao: "Faxina", categoria: "contas", valor: 220, pagou: "eu" }
    ],
    pagamentos: [["marina", "eu", 500]]
  }
];

function corpoDaDivisao(g, ids, todos) {
  if (g.valores) {
    return ["valores", { divisoes: Object.entries(g.valores).map(([k, valor]) => ({ pessoaId: ids[k], valor })) }];
  }
  if (g.porcentagem) {
    return ["porcentagem", { divisoes: Object.entries(g.porcentagem).map(([k, percentual]) => ({ pessoaId: ids[k], percentual })) }];
  }
  return ["igual", { pessoasIds: (g.entre || todos).map(k => ids[k]) }];
}

// Cria os exemplos para o usuário, tudo ou nada. Devolve os eventos criados.
export async function criarExemplos(user) {
  return prisma.$transaction(async tx => {
    const criados = [];
    for (const ex of EXEMPLOS) {
      const evento = await tx.evento.create({ data: { nome: ex.nome, userId: user.id, codigoConvite: gerarCodigoConvite() } });

      const ids = {};
      const eu = await tx.pessoa.create({
        data: { nome: user.nome, email: user.email, eventoId: evento.id, userId: user.id }
      });
      ids.eu = eu.id;
      for (const [chave, p] of Object.entries(ex.pessoas)) {
        const pessoa = await tx.pessoa.create({
          data: {
            nome: p.nome,
            email: `${chave}@example.com`,
            pixTipo: p.pixTipo ?? null,
            pixChave: p.pixChave ?? null,
            eventoId: evento.id
          }
        });
        ids[chave] = pessoa.id;
      }
      const todos = Object.keys(ids);

      for (const g of ex.gastos) {
        const valorCentavos = paraCentavos(g.valor);
        const [tipoDivisao, corpo] = corpoDaDivisao(g, ids, todos);
        const { erro, divisoes } = montarDivisoes(valorCentavos, tipoDivisao, corpo);
        if (erro) throw new Error(`Exemplo inválido (${g.descricao}): ${erro}`);
        await tx.gasto.create({
          data: {
            descricao: g.descricao,
            categoria: g.categoria ?? null,
            valorCentavos,
            tipoDivisao,
            pagoPorId: ids[g.pagou],
            eventoId: evento.id,
            divisoes: { create: divisoes }
          }
        });
      }

      for (const [de, para, valor] of ex.pagamentos) {
        await tx.pagamento.create({
          data: { eventoId: evento.id, deId: ids[de], paraId: ids[para], valorCentavos: paraCentavos(valor) }
        });
      }

      criados.push(evento);
    }
    return criados;
  }, { timeout: 30_000 });
}
