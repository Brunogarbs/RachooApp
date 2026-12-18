import { prisma } from "../lib/prisma.js";
import { buscarEventoDoUsuario, buscarPessoaDoUsuario } from "../utils/acesso.js";
import { emailValido, filtroEmail, normalizarEmail, texto } from "../utils/http.js";
import { normalizarChavePix } from "../utils/pix.js";
import { buscarUsuarioConfirmado, conviteEnviadoHaPouco, enviarConvite } from "../services/convite.service.js";

// Valida/normaliza os campos de PIX. Retorna { erro } ou { pixTipo, pixChave }
function lerPix(body) {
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

  return res.json(pessoaAtualizada);
}
