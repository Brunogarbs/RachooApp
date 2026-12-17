import { prisma } from "../lib/prisma.js";
import { buscarEventoDoUsuario } from "../utils/acesso.js";
import { montarDivisoes } from "../services/gasto.service.js";
import { paraCentavos } from "../utils/dinheiro.js";
import { serializarGasto } from "../utils/serializar.js";
import { HttpError, texto } from "../utils/http.js";

const incluirDetalhes = {
  pagoPor: true,
  divisoes: { include: { pessoa: true } }
};

// Valida o corpo (criação ou edição) e monta os dados do gasto.
// Divisão igual (padrão), por valores ou por porcentagem: veja
// montarDivisoes em services/gasto.service.js
async function lerGasto(body, eventoId) {
  const descricao = texto(body?.descricao);
  const { valor, pagoPorId } = body ?? {};
  const tipoDivisao = body?.tipoDivisao ?? "igual";

  if (!descricao || valor === undefined || !pagoPorId) {
    throw new HttpError(400, "Dados obrigatórios ausentes");
  }

  const totalCentavos = paraCentavos(valor);
  if (!Number.isFinite(totalCentavos) || totalCentavos <= 0) {
    throw new HttpError(400, "Valor deve ser maior que zero");
  }

  const { erro, divisoes } = montarDivisoes(totalCentavos, tipoDivisao, body);
  if (erro) {
    throw new HttpError(400, erro);
  }

  // Pagador e participantes precisam pertencer a este evento
  const ids = divisoes.map(d => d.pessoaId);
  const pessoasDoEvento = await prisma.pessoa.findMany({
    where: { eventoId, id: { in: [...ids, String(pagoPorId)] } },
    select: { id: true }
  });
  const idsValidos = new Set(pessoasDoEvento.map(p => p.id));

  if (!idsValidos.has(String(pagoPorId)) || ids.some(id => !idsValidos.has(id))) {
    throw new HttpError(400, "Pessoas informadas não pertencem a este evento");
  }

  return {
    dados: { descricao, valorCentavos: totalCentavos, tipoDivisao, pagoPorId: String(pagoPorId) },
    divisoes
  };
}

// Criar gasto
export async function createGasto(req, res) {
  if (!req.body?.eventoId) {
    return res.status(400).json({ error: "Dados obrigatórios ausentes" });
  }

  const evento = await buscarEventoDoUsuario(req.body.eventoId, req.userId);
  const { dados, divisoes } = await lerGasto(req.body, evento.id);

  const gasto = await prisma.gasto.create({
    data: { ...dados, eventoId: evento.id, divisoes: { create: divisoes } },
    include: incluirDetalhes
  });

  return res.status(201).json(serializarGasto(gasto));
}

// Editar gasto: recebe o mesmo corpo da criação e substitui descrição,
// valor, pagador e toda a divisão (o evento não muda)
export async function updateGasto(req, res) {
  const existente = await prisma.gasto.findFirst({
    where: { id: req.params.id, evento: { userId: req.userId } }
  });

  if (!existente) {
    return res.status(404).json({ error: "Gasto não encontrado" });
  }

  const { dados, divisoes } = await lerGasto(req.body, existente.eventoId);

  const [, gasto] = await prisma.$transaction([
    prisma.divisao.deleteMany({ where: { gastoId: existente.id } }),
    prisma.gasto.update({
      where: { id: existente.id },
      data: { ...dados, divisoes: { create: divisoes } },
      include: incluirDetalhes
    })
  ]);

  return res.json(serializarGasto(gasto));
}

// Listar gastos do evento
export async function listGastos(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.eventoId, req.userId);

  const gastos = await prisma.gasto.findMany({
    where: { eventoId: evento.id },
    include: incluirDetalhes,
    orderBy: { createdAt: "desc" }
  });

  return res.json(gastos.map(serializarGasto));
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
