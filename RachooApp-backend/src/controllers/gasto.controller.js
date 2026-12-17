import { prisma } from "../lib/prisma.js";
import { buscarEventoDoUsuario } from "../utils/acesso.js";
import { montarDivisoes } from "../services/gasto.service.js";
import { paraCentavos, paraReais } from "../utils/dinheiro.js";
import { texto } from "../utils/http.js";

const incluirDetalhes = {
  pagoPor: true,
  divisoes: { include: { pessoa: true } }
};

// Criar gasto. Divisão igual (padrão), por valores ou por porcentagem:
// veja montarDivisoes em services/gasto.service.js
export async function createGasto(req, res) {
  const descricao = texto(req.body?.descricao);
  const { valor, pagoPorId, eventoId } = req.body ?? {};
  const tipoDivisao = req.body?.tipoDivisao ?? "igual";

  if (!descricao || valor === undefined || !pagoPorId || !eventoId) {
    return res.status(400).json({ error: "Dados obrigatórios ausentes" });
  }

  const totalCentavos = paraCentavos(valor);
  if (!Number.isFinite(totalCentavos) || totalCentavos <= 0) {
    return res.status(400).json({ error: "Valor deve ser maior que zero" });
  }

  const { erro, divisoes } = montarDivisoes(totalCentavos, tipoDivisao, req.body);
  if (erro) {
    return res.status(400).json({ error: erro });
  }

  const evento = await buscarEventoDoUsuario(eventoId, req.userId);

  // Pagador e participantes precisam pertencer a este evento
  const ids = divisoes.map(d => d.pessoaId);
  const pessoasDoEvento = await prisma.pessoa.findMany({
    where: { eventoId: evento.id, id: { in: [...ids, String(pagoPorId)] } },
    select: { id: true }
  });
  const idsValidos = new Set(pessoasDoEvento.map(p => p.id));

  if (!idsValidos.has(String(pagoPorId)) || ids.some(id => !idsValidos.has(id))) {
    return res.status(400).json({ error: "Pessoas informadas não pertencem a este evento" });
  }

  const gasto = await prisma.gasto.create({
    data: {
      descricao,
      valor: paraReais(totalCentavos),
      tipoDivisao,
      pagoPorId: String(pagoPorId),
      eventoId: evento.id,
      divisoes: { create: divisoes }
    },
    include: incluirDetalhes
  });

  return res.status(201).json(gasto);
}

// Listar gastos do evento
export async function listGastos(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.eventoId, req.userId);

  const gastos = await prisma.gasto.findMany({
    where: { eventoId: evento.id },
    include: incluirDetalhes,
    orderBy: { createdAt: "desc" }
  });

  return res.json(gastos);
}

// Excluir gasto (divisões são removidas em cascata)
export async function deleteGasto(req, res) {
  const gasto = await prisma.gasto.findFirst({
    where: { id: req.params.id, evento: { userId: req.userId } }
  });

  if (!gasto) {
    return res.status(404).json({ error: "Gasto não encontrado" });
  }

  await prisma.gasto.delete({ where: { id: gasto.id } });

  return res.status(204).send();
}
