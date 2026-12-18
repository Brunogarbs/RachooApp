import { prisma } from "../lib/prisma.js";
import { paraReais } from "../utils/dinheiro.js";

// "Baixar meus dados" (LGPD, art. 18): o que o Rachoo App guarda sobre a conta,
// num JSON legível. Só dados da própria pessoa: nomes, emails e chaves PIX
// de outras pessoas não entram (nem em eventos que ela organiza). Ficam de
// fora também: hash da senha, tokens e os arquivos dos comprovantes.
const ACOES = {
  gasto_criado: "lançou um gasto",
  gasto_editado: "editou um gasto",
  gasto_excluido: "excluiu um gasto",
  pagamento_registrado: "registrou um pagamento",
  pagamento_desfeito: "desfez um pagamento",
  pessoa_adicionada: "adicionou uma pessoa",
  pessoa_removida: "removeu uma pessoa",
  pessoa_editada: "mudou o nome de uma pessoa",
  pessoa_entrou: "entrou no evento pelo link",
  pix_alterado: "alterou uma chave PIX",
  comprovante: "anexou um comprovante",
  evento_criado: "criou o evento",
  evento_editado: "renomeou o evento"
};

export async function exportarDados(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { nome: true, email: true, createdAt: true, emailVerificadoEm: true, termosAceitosEm: true, googleId: true, senha: true, pixTipo: true, pixChave: true }
  });

  const minhasPessoas = await prisma.pessoa.findMany({
    where: { userId },
    select: {
      id: true,
      nome: true,
      pixTipo: true,
      pixChave: true,
      evento: { select: { id: true, nome: true, descricao: true, createdAt: true, userId: true } }
    },
    orderBy: { evento: { createdAt: "asc" } }
  });

  const comprovante = { where: { enviadoPorId: userId }, select: { nome: true, tipo: true, tamanho: true, createdAt: true } };
  const saidaEventos = await Promise.all(minhasPessoas.map(async eu => {
    const [gastos, pagamentos] = await Promise.all([
      prisma.gasto.findMany({
        where: { eventoId: eu.evento.id, OR: [{ pagoPorId: eu.id }, { divisoes: { some: { pessoaId: eu.id } } }] },
        orderBy: { createdAt: "asc" },
        include: { divisoes: { where: { pessoaId: eu.id } }, comprovantes: comprovante }
      }),
      prisma.pagamento.findMany({
        where: { eventoId: eu.evento.id, OR: [{ deId: eu.id }, { paraId: eu.id }] },
        orderBy: { createdAt: "asc" },
        include: { comprovantes: comprovante }
      })
    ]);
    return {
      evento: eu.evento.nome,
      descricao: eu.evento.descricao,
      criadoEm: eu.evento.createdAt,
      papel: eu.evento.userId === userId ? "organizador" : "participante",
      meuNomeNoEvento: eu.nome,
      minhaChavePix: eu.pixChave ? { tipo: eu.pixTipo, chave: eu.pixChave } : null,
      gastos: gastos.map(g => ({
        descricao: g.descricao,
        valorTotal: paraReais(g.valorCentavos),
        categoria: g.categoria,
        paguei: g.pagoPorId === eu.id,
        minhaParte: g.divisoes[0] ? paraReais(g.divisoes[0].valorCentavos) : 0,
        lanceiEu: g.criadoPorId === userId,
        comprovantesQueEnviei: g.comprovantes,
        criadoEm: g.createdAt
      })),
      pagamentos: pagamentos.map(p => ({
        tipo: p.deId === eu.id ? "paguei" : "recebi",
        valor: paraReais(p.valorCentavos),
        comprovantesQueEnviei: p.comprovantes,
        criadoEm: p.createdAt
      }))
    };
  }));

  const [atividades, aparelhos] = await Promise.all([
    prisma.atividade.findMany({
      where: { autorId: userId },
      orderBy: { createdAt: "asc" },
      select: { tipo: true, createdAt: true, evento: { select: { nome: true } } }
    }),
    prisma.pushInscricao.findMany({ where: { userId }, select: { endpoint: true, createdAt: true } })
  ]);

  return {
    geradoEm: new Date(),
    sobre: "Dados da sua conta no Rachoo App. Só os seus: dados de outras pessoas dos eventos não entram. A senha não aparece (guardamos só uma versão embaralhada dela).",
    conta: {
      nome: user.nome,
      email: user.email,
      criadaEm: user.createdAt,
      emailConfirmadoEm: user.emailVerificadoEm,
      entraComGoogle: Boolean(user.googleId),
      temSenha: Boolean(user.senha),
      termosAceitosEm: user.termosAceitosEm,
      chavePix: user.pixChave ? { tipo: user.pixTipo, chave: user.pixChave } : null
    },
    eventos: saidaEventos,
    // Só o tipo: o texto do histórico cita outras pessoas
    minhasAcoes: atividades.map(a => ({ evento: a.evento.nome, acao: ACOES[a.tipo] ?? a.tipo, em: a.createdAt })),
    aparelhosComNotificacao: aparelhos.map(a => ({ servico: new URL(a.endpoint).hostname, desde: a.createdAt }))
  };
}
