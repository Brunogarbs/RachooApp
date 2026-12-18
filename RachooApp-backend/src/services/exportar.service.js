import { prisma } from "../lib/prisma.js";
import { paraReais } from "../utils/dinheiro.js";

// "Baixar meus dados" (LGPD, art. 18): tudo o que o rachoo guarda sobre a
// conta, num JSON legível. Eventos que a pessoa organiza vão completos; nos
// dos outros, só o que envolve ela. Ficam de fora: hash da senha, tokens e
// os arquivos dos comprovantes (só nome, tipo e tamanho).
export async function exportarDados(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, nome: true, email: true, createdAt: true, emailVerificadoEm: true, googleId: true, senha: true }
  });

  const eventos = await prisma.evento.findMany({
    where: { OR: [{ userId }, { pessoas: { some: { userId } } }] },
    orderBy: { createdAt: "asc" },
    include: {
      pessoas: true,
      gastos: { include: { divisoes: true, comprovantes: { select: { nome: true, tipo: true, tamanho: true, createdAt: true } } }, orderBy: { createdAt: "asc" } },
      pagamentos: { include: { comprovantes: { select: { nome: true, tipo: true, tamanho: true, createdAt: true } } }, orderBy: { createdAt: "asc" } }
    }
  });

  const saidaEventos = eventos.map(ev => {
    const organizo = ev.userId === userId;
    const nome = id => ev.pessoas.find(p => p.id === id)?.nome ?? null;
    const minha = ev.pessoas.find(p => p.userId === userId);
    const envolve = g => organizo || g.pagoPorId === minha?.id || g.divisoes.some(d => d.pessoaId === minha?.id);
    const pessoa = p => ({ nome: p.nome, email: p.email, pixTipo: p.pixTipo, pixChave: p.pixChave, souEu: p.userId === userId });
    return {
      nome: ev.nome,
      descricao: ev.descricao,
      criadoEm: ev.createdAt,
      papel: organizo ? "organizador" : "participante",
      ...(organizo ? { pessoas: ev.pessoas.map(pessoa) } : { euNoEvento: minha ? pessoa(minha) : null }),
      gastos: ev.gastos.filter(envolve).map(g => ({
        descricao: g.descricao,
        valor: paraReais(g.valorCentavos),
        categoria: g.categoria,
        pagoPor: nome(g.pagoPorId),
        lancadoPorMim: g.criadoPorId === userId,
        divisao: g.tipoDivisao,
        partes: (organizo ? g.divisoes : g.divisoes.filter(d => d.pessoaId === minha?.id))
          .map(d => ({ pessoa: nome(d.pessoaId), valor: paraReais(d.valorCentavos) })),
        comprovantes: g.comprovantes,
        criadoEm: g.createdAt
      })),
      pagamentos: ev.pagamentos
        .filter(p => organizo || p.deId === minha?.id || p.paraId === minha?.id)
        .map(p => ({ de: nome(p.deId), para: nome(p.paraId), valor: paraReais(p.valorCentavos), comprovantes: p.comprovantes, criadoEm: p.createdAt }))
    };
  });

  const [atividades, aparelhos] = await Promise.all([
    prisma.atividade.findMany({
      where: { autorId: userId },
      orderBy: { createdAt: "asc" },
      select: { texto: true, createdAt: true, evento: { select: { nome: true } } }
    }),
    prisma.pushInscricao.findMany({ where: { userId }, select: { endpoint: true, createdAt: true } })
  ]);

  return {
    geradoEm: new Date(),
    sobre: "Dados da sua conta no rachoo. A senha não aparece (guardamos só uma versão embaralhada dela).",
    conta: {
      nome: user.nome,
      email: user.email,
      criadaEm: user.createdAt,
      emailConfirmadoEm: user.emailVerificadoEm,
      entraComGoogle: Boolean(user.googleId),
      temSenha: Boolean(user.senha)
    },
    eventos: saidaEventos,
    minhasAcoes: atividades.map(a => ({ evento: a.evento.nome, acao: a.texto, em: a.createdAt })),
    aparelhosComNotificacao: aparelhos.map(a => ({ servico: new URL(a.endpoint).hostname, desde: a.createdAt }))
  };
}
