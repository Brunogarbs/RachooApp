import { prisma } from "../lib/prisma.js";
import { contasDoEvento, notificar } from "./push.service.js";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const reais = centavos => moeda.format(centavos / 100).replace(/\u00a0/g, " ");

// Nome de quem está agindo, como aparece no evento (pessoa), ou o da conta
async function nomeNoEvento(eventoId, userId) {
  const pessoa = await prisma.pessoa.findFirst({ where: { eventoId, userId }, select: { nome: true } });
  if (pessoa) return pessoa.nome;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { nome: true } });
  return user?.nome ?? "Alguém";
}

// Grava uma linha no histórico. Nunca derruba a ação principal: se falhar,
// só registra no log. avisar: contas que recebem notificação push ("evento"
// = todas as contas do evento menos quem fez).
export async function registrar({ eventoId, userId, tipo, texto, avisar, url, tag }) {
  let autorNome = "Alguém";
  try {
    autorNome = await nomeNoEvento(eventoId, userId);
    await prisma.atividade.create({ data: { eventoId, autorId: userId, autorNome, tipo, texto } });
  } catch (err) {
    console.error(`Histórico não registrado (${tipo}): ${err.message}`);
  }
  if (avisar) {
    // Sem await: a resposta não espera o envio das notificações
    void avisarContas({ eventoId, userId, avisar, corpo: `${autorNome} ${texto}`, url, tag });
  }
}

async function avisarContas({ eventoId, userId, avisar, corpo, url, tag }) {
  try {
    const ids = avisar === "evento" ? await contasDoEvento(eventoId, userId) : avisar.filter(id => id && id !== userId);
    if (!ids.length) return;
    const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { nome: true } });
    await notificar(ids, { titulo: evento?.nome ?? "Rachoo App", corpo, url: url ?? `/eventos/${eventoId}`, tag });
  } catch (err) {
    console.error(`Push não enviado: ${err.message}`);
  }
}

// O que mudou num gasto editado, em português ("valor de R$ 80,00 para R$ 90,00")
export function mudancasDoGasto(antes, depois, nomes) {
  const partes = [];
  if (antes.descricao !== depois.descricao) partes.push(`nome para "${depois.descricao}"`);
  if (antes.valorCentavos !== depois.valorCentavos) {
    partes.push(`valor de ${reais(antes.valorCentavos)} para ${reais(depois.valorCentavos)}`);
  }
  if (antes.pagoPorId !== depois.pagoPorId) partes.push(`quem pagou para ${nomes[depois.pagoPorId] ?? "outra pessoa"}`);
  if ((antes.categoria ?? null) !== (depois.categoria ?? null)) partes.push("categoria");
  // Na divisão igual, os valores seguem o total: só importa quem participa
  const igual = antes.tipoDivisao === "igual" && depois.tipoDivisao === "igual";
  const divisao = lista =>
    JSON.stringify([...lista].map(d => (igual ? d.pessoaId : `${d.pessoaId}:${d.valorCentavos}`)).sort());
  if (antes.tipoDivisao !== depois.tipoDivisao || divisao(antes.divisoes) !== divisao(depois.divisoes)) {
    partes.push("divisão");
  }
  return partes;
}

const LIMITE = 30;

// Página do histórico, do mais novo para o mais antigo. antes: id do
// último item da página anterior (cursor; o id desempata itens do mesmo
// instante).
export async function listarHistorico(eventoId, userId, antes) {
  const itens = await prisma.atividade.findMany({
    where: { eventoId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: LIMITE + 1,
    ...(antes && { cursor: { id: String(antes) }, skip: 1 })
  });
  return {
    itens: itens.slice(0, LIMITE).map(a => ({
      id: a.id,
      tipo: a.tipo,
      texto: a.texto,
      autor: a.autorNome,
      souEu: a.autorId === userId,
      createdAt: a.createdAt
    })),
    mais: itens.length > LIMITE
  };
}

// Histórico: mudança de nome e de chave PIX (a de PIX importa para a
// confiança do grupo: todos veem quem trocou a chave de quem).
export async function registrarMudancasPessoa(antes, depois, userId) {
  const eventoId = antes.eventoId;
  if (antes.nome !== depois.nome) {
    await registrar({ eventoId, userId, tipo: "pessoa_editada", texto: `mudou o nome de ${antes.nome} para ${depois.nome}` });
  }
  if (antes.pixChave !== depois.pixChave || antes.pixTipo !== depois.pixTipo) {
    const propria = antes.userId === userId;
    const acao = depois.pixChave ? (propria ? "atualizou a chave PIX" : `mudou a chave PIX de ${depois.nome}`)
      : (propria ? "removeu a chave PIX" : `removeu a chave PIX de ${depois.nome}`);
    // Quem teve a chave trocada por outra pessoa fica sabendo na hora
    await registrar({ eventoId, userId, tipo: "pix_alterado", texto: acao, avisar: propria ? null : [antes.userId] });
  }
}
