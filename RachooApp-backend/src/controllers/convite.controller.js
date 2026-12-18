import { prisma } from "../lib/prisma.js";
import { codigoConviteValido } from "../utils/verificacao.js";
import { HttpError, filtroEmail } from "../utils/http.js";
import { registrar } from "../services/historico.service.js";
import { completarPixDaConta } from "../services/pixConta.service.js";
import { calcularSaldosEvento } from "../services/divisao.service.js";
import { paraReais } from "../utils/dinheiro.js";

const INVALIDO = "Convite inválido. Peça um link novo para quem organiza o evento.";
const USADO = "Este convite já foi usado. Se for engano, peça um link novo para quem organiza o evento.";

// O código pode ser do evento (link geral) ou de uma pessoa (link individual:
// quem abrir assume aquela pessoa). Devolve { evento, pessoa }.
async function buscarConvite(codigo) {
  if (!codigoConviteValido(codigo)) throw new HttpError(404, INVALIDO);

  const evento = await prisma.evento.findUnique({
    where: { codigoConvite: codigo },
    include: { user: { select: { nome: true } } }
  });
  if (evento) return { evento, pessoa: null };

  const pessoa = await prisma.pessoa.findUnique({
    where: { conviteToken: codigo },
    include: { evento: { include: { user: { select: { nome: true } } } } }
  });
  if (!pessoa) throw new HttpError(404, INVALIDO);
  const { evento: doConvite, ...dados } = pessoa;
  return { evento: doConvite, pessoa: dados };
}

function dadosDoEvento(evento) {
  return { evento: evento.nome, descricao: evento.descricao, icone: evento.icone, organizador: evento.user.nome };
}

// Público: o que aparece para quem abre o link, antes de entrar
export async function verConvite(req, res) {
  const { evento, pessoa } = await buscarConvite(req.params.codigo);
  if (pessoa?.userId) throw new HttpError(410, USADO);
  return res.json({ ...dadosDoEvento(evento), pessoa: pessoa ? { nome: pessoa.nome } : null });
}

// Logado: já participa? E quais pessoas sem conta a pessoa pode "ser"
// (no link individual, a própria pessoa do convite e o saldo dela)
export async function situacaoConvite(req, res) {
  const { evento, pessoa } = await buscarConvite(req.params.codigo);
  const user = await prisma.user.findUnique({ where: { id: req.userId } });

  const minha = await prisma.pessoa.findFirst({
    where: { eventoId: evento.id, OR: [{ userId: user.id }, { email: filtroEmail(user.email) }] },
    select: { id: true, nome: true }
  });
  const jaParticipa = evento.userId === user.id || Boolean(minha);

  if (pessoa?.userId && pessoa.userId !== user.id) throw new HttpError(410, USADO);

  const vagas = jaParticipa || pessoa ? [] : await prisma.pessoa.findMany({
    // Quem tem link individual ativo fica fora: o organizador já mandou para alguém
    where: { eventoId: evento.id, userId: null, email: null, conviteToken: null },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" }
  });

  let convidada = null;
  if (pessoa) {
    const saldo = (await calcularSaldosEvento(evento.id)).find(s => s.pessoa.id === pessoa.id);
    convidada = {
      nome: pessoa.nome,
      // Já é esta pessoa (ex.: o email dela foi usado no cadastro)
      souEu: minha?.id === pessoa.id,
      pagou: paraReais(saldo?.pagou ?? 0),
      devia: paraReais(saldo?.devia ?? 0),
      saldo: paraReais(saldo?.saldo ?? 0)
    };
  }

  return res.json({
    eventoId: evento.id,
    ...dadosDoEvento(evento),
    jaParticipa,
    comoQuem: minha?.nome ?? null,
    pessoa: convidada,
    vagas
  });
}

// Link individual: a conta assume a pessoa do convite, com tudo o que já
// está no nome dela (gastos, divisões, pagamentos). O token fica guardado:
// o link deixa de valer para outras contas e mostra "já usado".
async function assumirPessoa(req, res, evento, pessoa, user) {
  const pronto = () => res.json({ eventoId: evento.id });
  if (pessoa.userId === user.id) return pronto();
  if (pessoa.userId) throw new HttpError(410, USADO);

  const outra = await prisma.pessoa.findFirst({
    where: { eventoId: evento.id, id: { not: pessoa.id }, OR: [{ userId: user.id }, { email: filtroEmail(user.email) }] },
    select: { nome: true }
  });
  if (outra) {
    return res.status(409).json({
      error: `Você já está neste evento como ${outra.nome}. Este convite é para ${pessoa.nome}: peça para quem organiza conferir.`
    });
  }

  // updateMany com as condições: se o link foi usado ou trocado no meio, não muda nada
  const { count } = await prisma.pessoa.updateMany({
    where: { id: pessoa.id, conviteToken: req.params.codigo, userId: null },
    data: { userId: user.id, email: user.email }
  });
  if (count === 0) throw new HttpError(410, USADO);

  await completarPixDaConta(user.id);
  await registrar({ eventoId: evento.id, userId: user.id, tipo: "pessoa_entrou", texto: `entrou no evento como ${pessoa.nome} pelo convite` });
  return pronto();
}

// Entrar no evento pelo link. pessoaId: "sou esta pessoa" (uma das vagas
// sem conta e sem email); sem ele, entra como pessoa nova.
export async function entrarPeloConvite(req, res) {
  const { evento, pessoa } = await buscarConvite(req.params.codigo);
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (pessoa) return assumirPessoa(req, res, evento, pessoa, user);
  const pronto = () => res.json({ eventoId: evento.id });

  if (await prisma.pessoa.findFirst({ where: { eventoId: evento.id, userId: user.id } })) {
    return pronto();
  }

  // Já estava no evento com o mesmo email: só vincula
  const peloEmail = await prisma.pessoa.findFirst({
    where: { eventoId: evento.id, email: filtroEmail(user.email), userId: null }
  });
  if (peloEmail) {
    await prisma.pessoa.update({ where: { id: peloEmail.id }, data: { userId: user.id } });
    await completarPixDaConta(user.id);
    return pronto();
  }

  const pessoaId = req.body?.pessoaId;
  if (pessoaId) {
    // updateMany com as condições: se alguém pegou a vaga antes, não muda nada
    const { count } = await prisma.pessoa.updateMany({
      where: { id: String(pessoaId), eventoId: evento.id, userId: null, email: null, conviteToken: null },
      data: { userId: user.id, email: user.email }
    });
    if (count === 0) {
      return res.status(409).json({ error: "Essa pessoa já entrou no evento. Escolha outra ou entre como nova." });
    }
    await completarPixDaConta(user.id);
    await registrar({ eventoId: evento.id, userId: user.id, tipo: "pessoa_entrou", texto: "entrou no evento pelo link" });
    return pronto();
  }

  await prisma.pessoa.create({
    data: { nome: user.nome, email: user.email, eventoId: evento.id, userId: user.id, pixTipo: user.pixTipo, pixChave: user.pixChave }
  });
  await registrar({ eventoId: evento.id, userId: user.id, tipo: "pessoa_entrou", texto: "entrou no evento pelo link" });
  return pronto();
}
