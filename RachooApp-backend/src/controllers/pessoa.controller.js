import { prisma } from "../lib/prisma.js";
import { buscarEventoDoUsuario, buscarPessoaDoUsuario } from "../utils/acesso.js";
import { emailValido, filtroEmail, normalizarEmail, texto } from "../utils/http.js";
import { normalizarChavePix } from "../utils/pix.js";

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

// Criar pessoa
export async function createPessoa(req, res) {
  const nome = texto(req.body?.nome);
  const email = normalizarEmail(req.body?.email);
  const { eventoId } = req.body ?? {};

  if (!nome || !email || !eventoId) {
    return res.status(400).json({ error: "Nome, email e evento são obrigatórios" });
  }
  if (!emailValido(email)) {
    return res.status(400).json({ error: "Email inválido" });
  }

  const pix = lerPix(req.body);
  if (pix.erro) {
    return res.status(400).json({ error: pix.erro });
  }

  const evento = await buscarEventoDoUsuario(eventoId, req.userId);

  if (await emailJaUsadoNoEvento(evento.id, email)) {
    return res.status(409).json({ error: "Já existe uma pessoa com este email no evento" });
  }

  // Se já existir um usuário confirmado com esse email, a pessoa fica vinculada a ele
  const user = await prisma.user.findFirst({ where: { email: filtroEmail(email), emailVerificadoEm: { not: null } } });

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

  return res.status(201).json(pessoa);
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
    const email = normalizarEmail(req.body.email);

    if (!emailValido(email)) {
      return res.status(400).json({ error: "Email inválido" });
    }

    if (email !== pessoa.email.toLowerCase()) {
      // Não permitir alterar o vínculo do criador
      if (pessoa.userId === req.userId) {
        return res.status(400).json({
          error: "Não é possível alterar o email do criador do evento"
        });
      }

      if (await emailJaUsadoNoEvento(pessoa.eventoId, email, pessoa.id)) {
        return res.status(409).json({ error: "Já existe uma pessoa com este email no evento" });
      }

      const user = await prisma.user.findFirst({ where: { email: filtroEmail(email), emailVerificadoEm: { not: null } } });
      data.email = email;
      data.userId = user?.id ?? null;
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
