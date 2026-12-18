import { prisma } from "../lib/prisma.js";
import { buscarEventoDoUsuario } from "../utils/acesso.js";
import { texto } from "../utils/http.js";
import { criarExemplos } from "../services/exemplos.service.js";
import { gerarCodigoConvite } from "../utils/verificacao.js";
import { buscarDadosEvento, calcularSaldos } from "../services/divisao.service.js";
import { paraReais } from "../utils/dinheiro.js";

// Criar evento
export async function createEvento(req, res) {
  const nome = texto(req.body?.nome);

  if (!nome) {
    return res.status(400).json({ error: "Nome do evento é obrigatório" });
  }

  const evento = await prisma.evento.create({
    data: { nome, userId: req.userId, codigoConvite: gerarCodigoConvite() }
  });

  return res.status(201).json(evento);
}

// Listar eventos do usuário: os que ele criou e os de que participa
// (pessoa do evento vinculada à conta dele pelo email)
export async function listEventos(req, res) {
  const eventos = await prisma.evento.findMany({
    where: {
      OR: [{ userId: req.userId }, { pessoas: { some: { userId: req.userId } } }]
    },
    include: { user: { select: { nome: true } } },
    orderBy: { createdAt: "desc" }
  });

  // Resumo para o card de cada evento: totais e a situação de quem está logado
  const resumos = await Promise.all(eventos.map(async evento => {
    const { pessoas, gastos, pagamentos } = await buscarDadosEvento(evento.id);
    const saldos = calcularSaldos(pessoas, gastos, pagamentos);
    const eu = saldos.find(s => s.pessoa.userId === req.userId);
    return {
      totalGasto: paraReais(saldos.reduce((soma, s) => soma + s.pagou, 0)),
      totalPessoas: pessoas.length,
      totalGastos: gastos.length,
      meuSaldo: eu ? paraReais(eu.saldo) : null
    };
  }));

  return res.json(
    eventos.map(({ user, ...evento }, i) => ({
      ...evento,
      ...resumos[i],
      papel: evento.userId === req.userId ? "dono" : "participante",
      criadoPor: user.nome
    }))
  );
}

// Buscar evento por ID
export async function getEventoById(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);
  return res.json(evento);
}

// Atualizar evento
export async function updateEvento(req, res) {
  const nome = texto(req.body?.nome);

  if (!nome) {
    return res.status(400).json({ error: "Nome do evento é obrigatório" });
  }

  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);

  const eventoAtualizado = await prisma.evento.update({
    where: { id: evento.id },
    data: { nome }
  });

  return res.json(eventoAtualizado);
}

// Excluir evento (pessoas, gastos e divisões são removidos em cascata)
export async function deleteEvento(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);

  await prisma.evento.delete({ where: { id: evento.id } });

  return res.status(204).send();
}

// Cria eventos de exemplo para conhecer o app. Só para quem ainda não
// organiza nenhum evento, para não virar jeito de encher o banco.
export async function createExemplos(req, res) {
  const jaTem = await prisma.evento.count({ where: { userId: req.userId } });
  if (jaTem > 0) {
    return res.status(409).json({ error: "Os exemplos só podem ser criados enquanto você não tem eventos" });
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  const eventos = await criarExemplos(user);

  return res.status(201).json(eventos);
}

// Gera um link de convite novo (o anterior deixa de funcionar)
export async function novoLinkConvite(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);

  const atualizado = await prisma.evento.update({
    where: { id: evento.id },
    data: { codigoConvite: gerarCodigoConvite() }
  });

  return res.json({ codigoConvite: atualizado.codigoConvite });
}
