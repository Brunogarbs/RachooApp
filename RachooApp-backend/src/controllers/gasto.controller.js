import { prisma } from "../lib/prisma.js";
import { buscarEventoDoUsuario } from "../utils/acesso.js";
import { dividirCentavos, paraCentavos, paraReais } from "../utils/dinheiro.js";
import { texto } from "../utils/http.js";

const incluirDetalhes = {
  pagoPor: true,
  divisoes: { include: { pessoa: true } }
};

// Criar gasto (dividido igualmente entre as pessoas selecionadas)
export async function createGasto(req, res) {
  const descricao = texto(req.body?.descricao);
  const { valor, pagoPorId, eventoId, pessoasIds } = req.body ?? {};

  if (!descricao || valor === undefined || !pagoPorId || !eventoId || !Array.isArray(pessoasIds) || !pessoasIds.length) {
    return res.status(400).json({ error: "Dados obrigatórios ausentes" });
  }

  const totalCentavos = paraCentavos(valor);
  if (!Number.isFinite(totalCentavos) || totalCentavos <= 0) {
    return res.status(400).json({ error: "Valor deve ser maior que zero" });
  }

  const evento = await buscarEventoDoUsuario(eventoId, req.userId);

  // Pagador e participantes precisam pertencer a este evento
  const idsUnicos = [...new Set(pessoasIds.map(String))];
  const pessoasDoEvento = await prisma.pessoa.findMany({
    where: { eventoId: evento.id, id: { in: [...idsUnicos, String(pagoPorId)] } },
    select: { id: true }
  });
  const idsValidos = new Set(pessoasDoEvento.map(p => p.id));

  if (!idsValidos.has(String(pagoPorId)) || idsUnicos.some(id => !idsValidos.has(id))) {
    return res.status(400).json({ error: "Pessoas informadas não pertencem a este evento" });
  }

  const partes = dividirCentavos(totalCentavos, idsUnicos.length);

  const gasto = await prisma.gasto.create({
    data: {
      descricao,
      valor: paraReais(totalCentavos),
      pagoPorId: String(pagoPorId),
      eventoId: evento.id,
      divisoes: {
        create: idsUnicos.map((pessoaId, i) => ({
          pessoaId,
          valor: paraReais(partes[i])
        }))
      }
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
