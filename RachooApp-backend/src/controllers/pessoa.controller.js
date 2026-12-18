import { prisma } from "../lib/prisma.js";
import { buscarAcessoEvento, buscarEventoDoUsuario, buscarPessoaDoUsuario } from "../utils/acesso.js";
import { emailValido, filtroEmail, formatarCentavos, normalizarEmail, texto } from "../utils/http.js";
import { normalizarChavePix } from "../utils/pix.js";
import {
  buscarUsuarioConfirmado,
  conviteEnviadoHaPouco,
  enviarConvite,
  enviarLembrete,
  lembreteEnviadoHaPouco
} from "../services/convite.service.js";
import { calcularDivisaoFinal } from "../services/divisao.service.js";
import { registrar, registrarMudancasPessoa } from "../services/historico.service.js";
import { aplicarPixDaConta, completarPixDaConta } from "../services/pixConta.service.js";
import { notificar } from "../services/push.service.js";
import { gerarTokenConvitePessoa } from "../utils/verificacao.js";

// Valida/normaliza os campos de PIX. Retorna { erro } ou { pixTipo, pixChave }
export function lerPix(body) {
  const pixTipo = texto(body?.pixTipo) || null;
  const pixChave = texto(body?.pixChave) || null;

  if (Boolean(pixTipo) !== Boolean(pixChave)) {
    return { erro: "Informe o tipo e a chave do PIX juntos" };
  }
  if (!pixTipo) {
    return { pixTipo: null, pixChave: null };
  }

  const { chave, erro } = normalizarChavePix(pixTipo, pixChave);
  return erro ? { erro } : { pixTipo, pixChave: chave };
}

// Email é opcional: "" ou ausente vira null. Retorna { erro } ou { email }
function lerEmail(valor) {
  const email = normalizarEmail(valor);
  if (!email) return { email: null };
  return emailValido(email) ? { email } : { erro: "Email inválido" };
}

async function emailJaUsadoNoEvento(eventoId, email, ignorarId) {
  const existente = await prisma.pessoa.findFirst({
    where: {
      eventoId,
      email: filtroEmail(email),
      ...(ignorarId && { NOT: { id: ignorarId } })
    }
  });
  return Boolean(existente);
}

// Criar pessoa. Email opcional; com email, manda convite (enviarConvite: false desliga)
export async function createPessoa(req, res) {
  const nome = texto(req.body?.nome);
  const { eventoId } = req.body ?? {};

  if (!nome || !eventoId) {
    return res.status(400).json({ error: "Nome e evento são obrigatórios" });
  }
  const { email, erro } = lerEmail(req.body?.email);
  if (erro) {
    return res.status(400).json({ error: erro });
  }

  const pix = lerPix(req.body);
  if (pix.erro) {
    return res.status(400).json({ error: pix.erro });
  }

  const evento = await buscarEventoDoUsuario(eventoId, req.userId);

  if (email && await emailJaUsadoNoEvento(evento.id, email)) {
    return res.status(409).json({ error: "Já existe uma pessoa com este email no evento" });
  }

  // Se já existir um usuário confirmado com esse email, a pessoa fica vinculada a ele
  const user = email ? await buscarUsuarioConfirmado(email) : null;

  const pessoa = await prisma.pessoa.create({
    data: {
      nome,
      email,
      pixTipo: pix.pixTipo,
      pixChave: pix.pixChave,
      eventoId: evento.id,
      userId: user?.id ?? null
    }
  });

  // Ninguém se convida: o organizador entra como pessoa do próprio evento
  let conviteEnviado = null;
  if (email && user?.id !== req.userId && req.body?.enviarConvite !== false) {
    const quemConvida = await prisma.user.findUnique({ where: { id: req.userId }, select: { nome: true } });
    conviteEnviado = await enviarConvite({ pessoa, evento, quemConvida });
  }

  await registrar({ eventoId: evento.id, userId: req.userId, tipo: "pessoa_adicionada", texto: `adicionou ${pessoa.nome}` });

  if (pessoa.userId && !pessoa.pixChave) await completarPixDaConta(pessoa.userId);

  return res.status(201).json({ ...pessoa, conviteEnviado });
}

// Reenviar o convite por email (só o organizador)
export async function reenviarConvite(req, res) {
  const pessoa = await buscarPessoaDoUsuario(req.params.id, req.userId);

  if (!pessoa.email) {
    return res.status(400).json({ error: "Esta pessoa não tem email" });
  }
  if (pessoa.userId === req.userId) {
    return res.status(400).json({ error: "Você não precisa se convidar" });
  }
  if (conviteEnviadoHaPouco(pessoa)) {
    return res.status(429).json({ error: "Convite enviado há pouco. Aguarde um minuto para reenviar." });
  }

  const [evento, quemConvida] = await Promise.all([
    prisma.evento.findUnique({ where: { id: pessoa.eventoId } }),
    prisma.user.findUnique({ where: { id: req.userId }, select: { nome: true } })
  ]);
  const conviteEnviado = await enviarConvite({ pessoa, evento, quemConvida });
  if (!conviteEnviado) {
    return res.status(502).json({ error: "Não foi possível enviar o email agora. Tente de novo daqui a pouco." });
  }

  return res.json({ conviteEnviado });
}

// Link de convite só desta pessoa (só o organizador). Já existe: devolve o
// mesmo; novo: true troca (o anterior deixa de valer).
export async function gerarLinkConvite(req, res) {
  const pessoa = await buscarPessoaDoUsuario(req.params.id, req.userId);
  if (pessoa.userId) {
    return res.status(400).json({ error: `${pessoa.nome} já tem conta e está no evento` });
  }

  const atual = await prisma.pessoa.findUnique({ where: { id: pessoa.id }, select: { conviteToken: true } });
  if (atual.conviteToken && req.body?.novo !== true) {
    return res.json({ token: atual.conviteToken });
  }

  const { conviteToken } = await prisma.pessoa.update({
    where: { id: pessoa.id },
    data: { conviteToken: gerarTokenConvitePessoa() },
    select: { conviteToken: true }
  });
  return res.json({ token: conviteToken });
}

// Cancelar o link de convite da pessoa (só o organizador)
export async function cancelarLinkConvite(req, res) {
  const pessoa = await buscarPessoaDoUsuario(req.params.id, req.userId);
  if (pessoa.userId) {
    return res.status(400).json({ error: `${pessoa.nome} já entrou no evento` });
  }
  await prisma.pessoa.update({ where: { id: pessoa.id }, data: { conviteToken: null } });
  return res.status(204).send();
}

// Listar pessoas do evento
export async function listPessoas(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.eventoId, req.userId);

  const pessoas = await prisma.pessoa.findMany({
    where: { eventoId: evento.id },
    orderBy: { nome: "asc" }
  });

  return res.json(pessoas);
}

// Deletar pessoa
export async function deletePessoa(req, res) {
  const pessoa = await buscarPessoaDoUsuario(req.params.id, req.userId);

  if (pessoa.userId === req.userId) {
    return res.status(400).json({ error: "Não é possível remover o criador do evento" });
  }

  // Remover uma pessoa com gastos ou pagamentos apagaria esses registros
  // em cascata, deixando o acerto do evento inconsistente.
  const [gastos, pagamentos] = await Promise.all([
    prisma.gasto.count({
      where: {
        OR: [{ pagoPorId: pessoa.id }, { divisoes: { some: { pessoaId: pessoa.id } } }]
      }
    }),
    prisma.pagamento.count({
      where: { OR: [{ deId: pessoa.id }, { paraId: pessoa.id }] }
    })
  ]);

  if (gastos > 0 || pagamentos > 0) {
    return res.status(409).json({
      error: "Esta pessoa tem gastos ou pagamentos no evento. Exclua-os antes de removê-la."
    });
  }

  await prisma.pessoa.delete({ where: { id: pessoa.id } });
  await registrar({ eventoId: pessoa.eventoId, userId: req.userId, tipo: "pessoa_removida", texto: `removeu ${pessoa.nome}` });

  return res.status(204).send();
}

// Atualizar pessoa (apenas os campos enviados são alterados)
export async function updatePessoa(req, res) {
  const pessoa = await buscarPessoaDoUsuario(req.params.id, req.userId);
  const data = {};

  if (req.body?.nome !== undefined) {
    data.nome = texto(req.body.nome);
    if (!data.nome) {
      return res.status(400).json({ error: "Nome é obrigatório" });
    }
  }

  if (req.body?.email !== undefined) {
    const { email, erro } = lerEmail(req.body.email);
    if (erro) {
      return res.status(400).json({ error: erro });
    }

    if (email !== (pessoa.email?.toLowerCase() ?? null)) {
      // Não permitir alterar o vínculo do criador
      if (pessoa.userId === req.userId) {
        return res.status(400).json({
          error: "Não é possível alterar o email do criador do evento"
        });
      }

      if (email && await emailJaUsadoNoEvento(pessoa.eventoId, email, pessoa.id)) {
        return res.status(409).json({ error: "Já existe uma pessoa com este email no evento" });
      }

      const user = email ? await buscarUsuarioConfirmado(email) : null;
      data.email = email;
      // Quem entrou pelo link (sem email) continua vinculado à conta
      data.userId = user?.id ?? (email ? null : pessoa.userId);
      data.conviteEnviadoEm = null;
    }
  }

  if (req.body?.pixTipo !== undefined || req.body?.pixChave !== undefined) {
    const pix = lerPix(req.body);
    if (pix.erro) {
      return res.status(400).json({ error: pix.erro });
    }
    data.pixTipo = pix.pixTipo;
    data.pixChave = pix.pixChave;
  }

  const pessoaAtualizada = await prisma.pessoa.update({
    where: { id: pessoa.id },
    data
  });
  await registrarMudancasPessoa(pessoa, pessoaAtualizada, req.userId);
  // Email trocado para o de alguém com conta: o PIX da conta vem junto
  if (pessoaAtualizada.userId && !pessoaAtualizada.pixChave) await completarPixDaConta(pessoaAtualizada.userId);

  return res.json(pessoaAtualizada);
}

// Atualizar PIX
export async function updatePix(req, res) {
  const pessoa = await buscarPessoaDoUsuario(req.params.id, req.userId);

  const pix = lerPix(req.body);
  if (pix.erro) {
    return res.status(400).json({ error: pix.erro });
  }

  const pessoaAtualizada = await prisma.pessoa.update({
    where: { id: pessoa.id },
    data: { pixTipo: pix.pixTipo, pixChave: pix.pixChave }
  });
  await registrarMudancasPessoa(pessoa, pessoaAtualizada, req.userId);

  return res.json(pessoaAtualizada);
}

// Lembrete de pagamento por email. Pode mandar: o organizador ou alguém que
// tem a receber dessa pessoa. Um por hora para cada pessoa.
export async function enviarLembretePagamento(req, res) {
  const pessoa = await prisma.pessoa.findUnique({ where: { id: String(req.params.id) } });
  if (!pessoa) {
    return res.status(404).json({ error: "Pessoa não encontrada" });
  }
  const acesso = await buscarAcessoEvento(pessoa.eventoId, req.userId);

  const transferencias = await calcularDivisaoFinal(pessoa.eventoId);
  const dividas = transferencias.filter(t => t.de.id === pessoa.id);
  const podeLembrar = acesso.papel === "dono" || dividas.some(t => t.para.id === acesso.minhaPessoaId);

  if (!podeLembrar) {
    return res.status(403).json({ error: "Só quem organiza ou quem tem a receber pode mandar lembrete" });
  }
  if (!dividas.length) {
    return res.status(400).json({ error: `${pessoa.nome} não tem nada pendente` });
  }
  if (!pessoa.email) {
    return res.status(400).json({ error: `${pessoa.nome} não tem email cadastrado` });
  }
  if (lembreteEnviadoHaPouco(pessoa)) {
    return res.status(429).json({ error: "Já foi mandado um lembrete na última hora. Tente mais tarde." });
  }

  const quemLembra = await prisma.user.findUnique({ where: { id: req.userId }, select: { nome: true } });
  const totalCentavos = dividas.reduce((soma, t) => soma + Math.round(t.valor * 100), 0);
  const enviado = await enviarLembrete({
    pessoa,
    evento: acesso.evento,
    quemLembra: quemLembra.nome,
    total: formatarCentavos(totalCentavos),
    dividas: dividas.map(t => ({ para: t.para.nome, valor: formatarCentavos(Math.round(t.valor * 100)) }))
  });
  if (!enviado) {
    return res.status(502).json({ error: "Não foi possível enviar o email agora. Tente de novo daqui a pouco." });
  }
  if (pessoa.userId) {
    void notificar([pessoa.userId], {
      titulo: acesso.evento.nome,
      corpo: `${quemLembra.nome} lembrou: você tem ${formatarCentavos(totalCentavos)} para pagar`,
      url: `/eventos/${acesso.evento.id}`,
      tag: `lembrete-${pessoa.id}`
    });
  }
  return res.json({ enviado: true });
}

// Quem participa edita os próprios dados no evento: nome e PIX.
// (O email é o da conta, que vincula a pessoa a ela.)
export async function atualizarMeusDados(req, res) {
  const acesso = await buscarAcessoEvento(req.params.eventoId, req.userId);
  if (!acesso.minhaPessoaId) {
    return res.status(404).json({ error: "Você não está neste evento" });
  }

  const data = {};
  if (req.body?.nome !== undefined) {
    data.nome = texto(req.body.nome);
    if (!data.nome) {
      return res.status(400).json({ error: "Nome é obrigatório" });
    }
  }
  let pixDaConta = null;
  if (req.body?.pixTipo !== undefined || req.body?.pixChave !== undefined) {
    const pix = lerPix(req.body);
    if (pix.erro) {
      return res.status(400).json({ error: pix.erro });
    }
    pixDaConta = { pixTipo: pix.pixTipo, pixChave: pix.pixChave };
  }

  // A chave PIX é da conta: vale para todos os eventos
  if (pixDaConta) await aplicarPixDaConta(req.userId, pixDaConta);
  const antes = await prisma.pessoa.findUnique({ where: { id: acesso.minhaPessoaId } });
  const pessoa = await prisma.pessoa.update({
    where: { id: acesso.minhaPessoaId },
    data,
    select: { id: true, nome: true, email: true, pixTipo: true, pixChave: true, eventoId: true, userId: true }
  });
  await registrarMudancasPessoa(antes, pessoa, req.userId);
  delete pessoa.eventoId;
  delete pessoa.userId;
  return res.json(pessoa);
}

// Meus dados no evento (para preencher a tela)
export async function verMeusDados(req, res) {
  const acesso = await buscarAcessoEvento(req.params.eventoId, req.userId);
  if (!acesso.minhaPessoaId) {
    return res.status(404).json({ error: "Você não está neste evento" });
  }
  const [pessoa, user] = await Promise.all([
    prisma.pessoa.findUnique({
      where: { id: acesso.minhaPessoaId },
      select: { id: true, nome: true, email: true, pixTipo: true, pixChave: true }
    }),
    prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } })
  ]);
  return res.json({ ...pessoa, email: pessoa.email ?? user.email, evento: { id: acesso.evento.id, nome: acesso.evento.nome } });
}
