import { prisma } from "../lib/prisma.js";
import { calcularSaldosEvento } from "../services/divisao.service.js";
import { buscarAcessoEvento } from "../utils/acesso.js";
import { paraCentavos } from "../utils/dinheiro.js";
import { serializarPagamento } from "../utils/serializar.js";
import { formatarCentavos } from "../utils/http.js";
import { registrar, reais } from "../services/historico.service.js";

// Dono do evento pode tudo; participante só mexe em pagamentos em que ele
// é quem paga ou quem recebe.
function podeMexer({ papel, minhaPessoaId }, deId, paraId) {
  return papel === "dono" || (minhaPessoaId && [deId, paraId].includes(minhaPessoaId));
}

// Registrar pagamento (ex.: "Duda já pagou R$ 40 ao Caio")
export async function createPagamento(req, res) {
  const { eventoId, deId, paraId, valor } = req.body ?? {};

  if (!eventoId || !deId || !paraId || valor === undefined) {
    return res.status(400).json({ error: "Evento, quem pagou, quem recebeu e valor são obrigatórios" });
  }
  if (deId === paraId) {
    return res.status(400).json({ error: "Quem paga e quem recebe devem ser pessoas diferentes" });
  }

  const centavos = paraCentavos(valor);
  if (!Number.isFinite(centavos) || centavos <= 0) {
    return res.status(400).json({ error: "Valor deve ser maior que zero" });
  }

  const acesso = await buscarAcessoEvento(eventoId, req.userId);
  if (!podeMexer(acesso, deId, paraId)) {
    return res.status(403).json({ error: "Você só pode registrar pagamentos feitos ou recebidos por você" });
  }

  const saldos = await calcularSaldosEvento(acesso.evento.id);
  const devedor = saldos.find(s => s.pessoa.id === deId);
  const credor = saldos.find(s => s.pessoa.id === paraId);

  if (!devedor || !credor) {
    return res.status(400).json({ error: "Pessoas informadas não pertencem a este evento" });
  }

  // Evita pagar a mais (ex.: clique duplo em "marcar como pago")
  const limite = Math.min(-devedor.saldo, credor.saldo);
  if (centavos > limite) {
    return res.status(400).json({
      error: limite > 0
        ? `Valor acima do pendente entre essas pessoas (máximo ${formatarCentavos(limite)})`
        : `${devedor.pessoa.nome} não tem valor pendente com ${credor.pessoa.nome}`
    });
  }

  const pagamento = await prisma.pagamento.create({
    data: { eventoId: acesso.evento.id, deId, paraId, valorCentavos: centavos },
    include: { de: { select: { id: true, nome: true, userId: true } }, para: { select: { id: true, nome: true, userId: true } } }
  });

  await registrar({
    eventoId: acesso.evento.id,
    userId: req.userId,
    tipo: "pagamento_registrado",
    texto: `registrou que ${pagamento.de.nome} pagou ${reais(centavos)} a ${pagamento.para.nome}`,
    avisar: [pagamento.de.userId, pagamento.para.userId],
    tag: `pagamento-${pagamento.id}`
  });

  const pessoa = ({ id, nome }) => ({ id, nome });
  return res.status(201).json(serializarPagamento({ ...pagamento, de: pessoa(pagamento.de), para: pessoa(pagamento.para) }));
}

// Desfazer pagamento
export async function deletePagamento(req, res) {
  const pagamento = await prisma.pagamento.findUnique({
    where: { id: String(req.params.id) },
    include: { de: { select: { nome: true } }, para: { select: { nome: true } } }
  });

  if (!pagamento) {
    return res.status(404).json({ error: "Pagamento não encontrado" });
  }

  const acesso = await buscarAcessoEvento(pagamento.eventoId, req.userId);
  if (!podeMexer(acesso, pagamento.deId, pagamento.paraId)) {
    return res.status(403).json({ error: "Você só pode desfazer pagamentos feitos ou recebidos por você" });
  }

  await prisma.pagamento.delete({ where: { id: pagamento.id } });
  await registrar({
    eventoId: pagamento.eventoId,
    userId: req.userId,
    tipo: "pagamento_desfeito",
    texto: `desfez o pagamento de ${reais(pagamento.valorCentavos)} de ${pagamento.de.nome} a ${pagamento.para.nome}`
  });

  return res.status(204).send();
}
