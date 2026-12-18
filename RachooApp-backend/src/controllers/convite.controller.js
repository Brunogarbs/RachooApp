import { prisma } from "../lib/prisma.js";
import { codigoConviteValido } from "../utils/verificacao.js";
import { HttpError, filtroEmail } from "../utils/http.js";
import { registrar } from "../services/historico.service.js";
import { completarPixDaConta } from "../services/pixConta.service.js";

async function buscarPorCodigo(codigo) {
  const evento = codigoConviteValido(codigo)
    ? await prisma.evento.findUnique({
      where: { codigoConvite: codigo },
      include: { user: { select: { nome: true } } }
    })
    : null;
  if (!evento) {
    throw new HttpError(404, "Convite inválido. Peça um link novo para quem organiza o evento.");
  }
  return evento;
}

// Público: o que aparece para quem abre o link, antes de entrar
export async function verConvite(req, res) {
  const evento = await buscarPorCodigo(req.params.codigo);
  return res.json({ evento: evento.nome, descricao: evento.descricao, icone: evento.icone, organizador: evento.user.nome });
}

// Logado: já participa? E quais pessoas sem conta a pessoa pode "ser"
export async function situacaoConvite(req, res) {
  const evento = await buscarPorCodigo(req.params.codigo);
  const user = await prisma.user.findUnique({ where: { id: req.userId } });

  const jaParticipa = evento.userId === user.id || Boolean(await prisma.pessoa.findFirst({
    where: { eventoId: evento.id, OR: [{ userId: user.id }, { email: filtroEmail(user.email) }] }
  }));

  const vagas = jaParticipa ? [] : await prisma.pessoa.findMany({
    where: { eventoId: evento.id, userId: null, email: null },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" }
  });

  return res.json({
    eventoId: evento.id,
    evento: evento.nome,
    descricao: evento.descricao,
    icone: evento.icone,
    organizador: evento.user.nome,
    jaParticipa,
    vagas
  });
}

// Entrar no evento pelo link. pessoaId: "sou esta pessoa" (uma das vagas
// sem conta e sem email); sem ele, entra como pessoa nova.
export async function entrarPeloConvite(req, res) {
  const evento = await buscarPorCodigo(req.params.codigo);
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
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
      where: { id: String(pessoaId), eventoId: evento.id, userId: null, email: null },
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
