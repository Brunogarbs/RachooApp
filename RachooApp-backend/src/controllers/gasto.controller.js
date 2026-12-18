import { prisma } from "../lib/prisma.js";
import { buscarAcessoEvento, buscarEventoDoUsuario } from "../utils/acesso.js";
import { montarDivisoes } from "../services/gasto.service.js";
import { paraCentavos } from "../utils/dinheiro.js";
import { serializarGasto } from "../utils/serializar.js";
import { HttpError, texto } from "../utils/http.js";
import { categoriaValida } from "../utils/categorias.js";
import { registrar, reais, mudancasDoGasto } from "../services/historico.service.js";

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
  const categoria = body?.categoria || null;
  if (categoria !== null && !categoriaValida(categoria)) {
    throw new HttpError(400, "Categoria inválida");
  }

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
    dados: { descricao, valorCentavos: totalCentavos, tipoDivisao, categoria, pagoPorId: String(pagoPorId) },
    divisoes
  };
}

// Quem pode editar/excluir um gasto: o organizador, quem lançou e quem pagou
export function podeMexerNoGasto(acesso, gasto, userId) {
  return acesso.papel === "dono" ||
    gasto.criadoPorId === userId ||
    Boolean(acesso.minhaPessoaId && gasto.pagoPorId === acesso.minhaPessoaId);
}

// Gasto do evento + acesso de quem está logado (404 se não participa)
async function buscarGastoComAcesso(id, userId) {
  const gasto = await prisma.gasto.findUnique({ where: { id: String(id) }, include: { divisoes: true } });
  if (!gasto) throw new HttpError(404, "Gasto não encontrado");
  const acesso = await buscarAcessoEvento(gasto.eventoId, userId);
  return { gasto, acesso };
}

// Criar gasto: o organizador e qualquer participante do evento
export async function createGasto(req, res) {
  if (!req.body?.eventoId) {
    return res.status(400).json({ error: "Dados obrigatórios ausentes" });
  }

  const { evento, papel, minhaPessoaId } = await buscarAcessoEvento(req.body.eventoId, req.userId);
  if (papel !== "dono" && !minhaPessoaId) {
    return res.status(403).json({ error: "Você não participa deste evento" });
  }
  const { dados, divisoes } = await lerGasto(req.body, evento.id);

  const gasto = await prisma.gasto.create({
    data: { ...dados, eventoId: evento.id, criadoPorId: req.userId, divisoes: { create: divisoes } },
    include: incluirDetalhes
  });

  await registrar({
    eventoId: evento.id,
    userId: req.userId,
    tipo: "gasto_criado",
    texto: `lançou "${gasto.descricao}" de ${reais(gasto.valorCentavos)}, pago por ${gasto.pagoPor.nome}`,
    avisar: "evento",
    url: `/eventos/${evento.id}?aba=gastos`,
    tag: `gasto-${gasto.id}`
  });

  return res.status(201).json(serializarGasto(gasto));
}

// Editar gasto: recebe o mesmo corpo da criação e substitui descrição,
// valor, pagador e toda a divisão (o evento não muda)
export async function updateGasto(req, res) {
  const { gasto: existente, acesso } = await buscarGastoComAcesso(req.params.id, req.userId);
  if (!podeMexerNoGasto(acesso, existente, req.userId)) {
    return res.status(403).json({ error: "Só quem organiza, quem lançou ou quem pagou pode editar este gasto" });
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

  const mudancas = mudancasDoGasto(existente, gasto, { [gasto.pagoPorId]: gasto.pagoPor.nome });
  if (mudancas.length) {
    await registrar({
      eventoId: gasto.eventoId,
      userId: req.userId,
      tipo: "gasto_editado",
      texto: `editou "${existente.descricao}": ${mudancas.join(", ")}`
    });
  }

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
  const { gasto, acesso } = await buscarGastoComAcesso(req.params.id, req.userId);
  if (!podeMexerNoGasto(acesso, gasto, req.userId)) {
    return res.status(403).json({ error: "Só quem organiza, quem lançou ou quem pagou pode excluir este gasto" });
  }

  await prisma.gasto.delete({ where: { id: gasto.id } });
  await registrar({
    eventoId: gasto.eventoId,
    userId: req.userId,
    tipo: "gasto_excluido",
    texto: `excluiu "${gasto.descricao}" de ${reais(gasto.valorCentavos)}`
  });

  return res.status(204).send();
}
