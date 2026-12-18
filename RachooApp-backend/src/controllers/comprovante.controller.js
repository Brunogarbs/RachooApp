import { prisma } from "../lib/prisma.js";
import { buscarAcessoEvento } from "../utils/acesso.js";
import { HttpError } from "../utils/http.js";
import { resumoComprovante } from "../utils/serializar.js";
import { registrar } from "../services/historico.service.js";

export const TAMANHO_MAXIMO = 3 * 1024 * 1024; // 3 MB
const MAXIMO_POR_ITEM = 5;

// Confere o tipo pelos primeiros bytes do arquivo, não pelo que o cliente diz
export function tipoDoArquivo(dados) {
  if (!Buffer.isBuffer(dados) || dados.length < 12) return null;
  if (dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return "image/jpeg";
  if (dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (dados.toString("latin1", 0, 4) === "RIFF" && dados.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (dados.toString("latin1", 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

function nomeDoArquivo(cabecalho, tipo) {
  let nome = "";
  try {
    nome = decodeURIComponent(String(cabecalho || ""));
  } catch {
    nome = "";
  }
  nome = nome.replace(/[\\/\r\n"]/g, "").trim().slice(0, 120);
  return nome || (tipo === "application/pdf" ? "comprovante.pdf" : "comprovante.jpg");
}

const pessoaDoUsuario = acesso => acesso.minhaPessoaId;

// Quem pode anexar/apagar: dono do evento; no gasto, quem pagou ou quem
// lançou; no pagamento, quem pagou ou quem recebeu.
function podeMexer(acesso, alvo, userId) {
  if (acesso.papel === "dono") return true;
  if (alvo.gasto?.criadoPorId && alvo.gasto.criadoPorId === userId) return true;
  const eu = pessoaDoUsuario(acesso);
  if (!eu) return false;
  if (alvo.gasto) return alvo.gasto.pagoPorId === eu;
  return [alvo.pagamento.deId, alvo.pagamento.paraId].includes(eu);
}

async function buscarAlvo({ gastoId, pagamentoId }) {
  if (gastoId) {
    const gasto = await prisma.gasto.findUnique({ where: { id: String(gastoId) } });
    if (!gasto) throw new HttpError(404, "Gasto não encontrado");
    return { gasto, eventoId: gasto.eventoId };
  }
  if (pagamentoId) {
    const pagamento = await prisma.pagamento.findUnique({ where: { id: String(pagamentoId) } });
    if (!pagamento) throw new HttpError(404, "Pagamento não encontrado");
    return { pagamento, eventoId: pagamento.eventoId };
  }
  throw new HttpError(400, "Informe o gasto ou o pagamento do comprovante");
}

// POST /comprovantes?gastoId=... ou ?pagamentoId=...  (corpo: o arquivo)
export async function enviarComprovante(req, res) {
  const { gastoId, pagamentoId } = req.query;
  if (gastoId && pagamentoId) {
    throw new HttpError(400, "Anexe a um gasto ou a um pagamento, não aos dois");
  }

  const alvo = await buscarAlvo({ gastoId, pagamentoId });
  const acesso = await buscarAcessoEvento(alvo.eventoId, req.userId);
  if (!podeMexer(acesso, alvo, req.userId)) {
    return res.status(403).json({ error: "Você não pode anexar comprovantes aqui" });
  }

  const dados = req.body;
  if (!Buffer.isBuffer(dados) || dados.length === 0) {
    return res.status(400).json({ error: "Envie o arquivo do comprovante" });
  }
  const tipo = tipoDoArquivo(dados);
  if (!tipo) {
    return res.status(400).json({ error: "Envie uma foto (JPG, PNG ou WEBP) ou um PDF" });
  }

  const onde = alvo.gasto ? { gastoId: alvo.gasto.id } : { pagamentoId: alvo.pagamento.id };
  if ((await prisma.comprovante.count({ where: onde })) >= MAXIMO_POR_ITEM) {
    return res.status(400).json({ error: `Limite de ${MAXIMO_POR_ITEM} comprovantes por item` });
  }

  const comprovante = await prisma.comprovante.create({
    data: {
      ...onde,
      eventoId: alvo.eventoId,
      nome: nomeDoArquivo(req.get("x-nome-arquivo"), tipo),
      tipo,
      tamanho: dados.length,
      dados,
      enviadoPorId: req.userId
    },
    ...resumoComprovante
  });
  await registrar({
    eventoId: alvo.eventoId,
    userId: req.userId,
    tipo: "comprovante",
    texto: alvo.gasto ? `anexou um comprovante em "${alvo.gasto.descricao}"` : "anexou um comprovante a um pagamento"
  });

  return res.status(201).json(comprovante);
}

async function buscarComAcesso(id, userId) {
  const comprovante = await prisma.comprovante.findUnique({
    where: { id: String(id) },
    include: { gasto: true, pagamento: true }
  });
  if (!comprovante) throw new HttpError(404, "Comprovante não encontrado");
  const acesso = await buscarAcessoEvento(comprovante.eventoId, userId);
  return { comprovante, acesso };
}

// GET /comprovantes/:id  -> o arquivo (qualquer pessoa do evento vê)
export async function verComprovante(req, res) {
  const { comprovante } = await buscarComAcesso(req.params.id, req.userId);
  res.set({
    "Content-Type": comprovante.tipo,
    "Content-Length": comprovante.tamanho,
    "Content-Disposition": `inline; filename="${encodeURIComponent(comprovante.nome)}"`,
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff"
  });
  return res.send(Buffer.from(comprovante.dados));
}

// DELETE /comprovantes/:id
export async function apagarComprovante(req, res) {
  const { comprovante, acesso } = await buscarComAcesso(req.params.id, req.userId);
  const mandou = comprovante.enviadoPorId === req.userId;
  if (!mandou && !podeMexer(acesso, comprovante, req.userId)) {
    return res.status(403).json({ error: "Você não pode apagar este comprovante" });
  }
  await prisma.comprovante.delete({ where: { id: comprovante.id } });
  return res.status(204).send();
}
