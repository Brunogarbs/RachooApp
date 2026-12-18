import bcrypt from "bcryptjs";
import { emailValido, erroSenha, normalizarEmail, texto } from "../utils/http.js";
import { buscarUsuarioConfirmado } from "../services/convite.service.js";
import { prisma } from "../lib/prisma.js";
import { respostaAuth } from "./auth.controller.js";
import { verificarTokenGoogle } from "../lib/google.js";
import { exportarDados } from "../services/exportar.service.js";
import { aplicarPixDaConta } from "../services/pixConta.service.js";
import { lerPix } from "./pessoa.controller.js";

export async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, nome: true, email: true, senha: true, googleId: true, pixTipo: true, pixChave: true }
  });

  if (!user) {
    return res.status(404).json({ error: "Usuário não encontrado" });
  }

  const { senha, googleId, ...dados } = user;
  return res.json({ ...dados, temSenha: Boolean(senha), temGoogle: Boolean(googleId) });
}

// Busca por email ao adicionar alguém num evento: diz se já tem conta
// (email confirmado) para o app avisar que tipo de convite vai.
export async function buscarUsuario(req, res) {
  const email = normalizarEmail(req.query?.email);
  if (!emailValido(email)) {
    return res.status(400).json({ error: "Email inválido" });
  }
  const user = await buscarUsuarioConfirmado(email);
  return res.json(user ? { cadastrado: true, nome: user.nome } : { cadastrado: false });
}

// Minha conta: trocar o nome
export async function atualizarMe(req, res) {
  const nome = texto(req.body?.nome);
  if (!nome) {
    return res.status(400).json({ error: "Informe seu nome" });
  }
  if (nome.length > 80) {
    return res.status(400).json({ error: "Nome muito longo" });
  }
  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { nome },
    select: { id: true, nome: true, email: true }
  });
  return res.json(user);
}

// Minha conta: trocar a senha (pede a atual)
export async function trocarSenha(req, res) {
  const { senhaAtual, novaSenha } = req.body ?? {};
  if (typeof senhaAtual !== "string" || typeof novaSenha !== "string") {
    return res.status(400).json({ error: "Informe a senha atual e a nova" });
  }
  if (erroSenha(novaSenha)) {
    return res.status(400).json({ error: erroSenha(novaSenha) });
  }
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (user && !user.senha) {
    return res.status(400).json({ error: "Você ainda não tem senha. Use \"Criar senha\" para receber o link por email." });
  }
  if (!user || !(await bcrypt.compare(senhaAtual, user.senha))) {
    return res.status(400).json({ error: "Senha atual incorreta" });
  }
  // Os outros aparelhos saem; este recebe um token novo e continua logado
  const atualizado = await prisma.user.update({
    where: { id: user.id },
    data: {
      senha: await bcrypt.hash(novaSenha, 10),
      tokenVersao: { increment: 1 },
      resetSenhaTokenHash: null,
      resetSenhaExpiraEm: null
    }
  });
  return res.json(respostaAuth(atualizado));
}

// Sair de todos os aparelhos (inclusive este): invalida todos os tokens
export async function sairDeTodos(req, res) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: req.userId }, data: { tokenVersao: { increment: 1 } } }),
    // Aparelhos deslogados param de receber notificações
    prisma.pushInscricao.deleteMany({ where: { userId: req.userId } })
  ]);
  return res.status(204).send();
}

// Quem entra só pelo Google confirma entrando de novo pelo Google: o token
// precisa ser desta conta e recente
const GOOGLE_RECENTE_MS = 10 * 60 * 1000;

async function confirmouPeloGoogle(user, credencial) {
  if (!user.googleId || !credencial) return false;
  const google = await verificarTokenGoogle(credencial);
  return google.googleId === user.googleId && Date.now() - google.emitidoEm < GOOGLE_RECENTE_MS;
}

// Excluir a conta (pede a senha, ou o Google para quem não tem senha). Os
// eventos que a pessoa organiza são apagados; nos eventos dos outros ela
// continua como participante, só que sem conta vinculada (o acerto não muda).
export async function excluirConta(req, res) {
  const senha = req.body?.senha;
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) {
    return res.status(404).json({ error: "Usuário não encontrado" });
  }

  if (user.senha) {
    if (typeof senha !== "string" || !senha) {
      return res.status(400).json({ error: "Digite sua senha para confirmar" });
    }
    if (!(await bcrypt.compare(senha, user.senha))) {
      return res.status(400).json({ error: "Senha incorreta" });
    }
  } else if (!(await confirmouPeloGoogle(user, req.body?.credencialGoogle))) {
    return res.status(400).json({ error: "Confirme com sua conta Google para excluir" });
  }

  await prisma.$transaction([
    prisma.evento.deleteMany({ where: { userId: user.id } }),
    prisma.pessoa.updateMany({ where: { userId: user.id }, data: { userId: null } }),
    prisma.user.delete({ where: { id: user.id } })
  ]);

  return res.status(204).send();
}

// GET /me/dados -> arquivo JSON com tudo o que guardamos da conta
export async function baixarMeusDados(req, res) {
  const dados = await exportarDados(req.userId);
  const dia = new Date().toISOString().slice(0, 10);
  res.set("Content-Disposition", `attachment; filename="rachooapp-meus-dados-${dia}.json"`);
  res.set("Cache-Control", "no-store");
  return res.type("application/json").send(JSON.stringify(dados, null, 2));
}

// PUT /me/pix { pixTipo, pixChave } -> chave PIX da conta, aplicada em todos
// os eventos (vazio remove)
export async function atualizarMeuPix(req, res) {
  const pix = lerPix(req.body);
  if (pix.erro) {
    return res.status(400).json({ error: pix.erro });
  }
  await aplicarPixDaConta(req.userId, pix);
  return res.json(pix);
}
