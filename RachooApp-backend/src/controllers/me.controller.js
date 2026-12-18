import bcrypt from "bcryptjs";
import { emailValido, erroSenha, normalizarEmail, texto } from "../utils/http.js";
import { buscarUsuarioConfirmado } from "../services/convite.service.js";
import { prisma } from "../lib/prisma.js";
import { respostaAuth } from "./auth.controller.js";

export async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, nome: true, email: true }
  });

  if (!user) {
    return res.status(404).json({ error: "Usuário não encontrado" });
  }

  return res.json(user);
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
  await prisma.user.update({ where: { id: req.userId }, data: { tokenVersao: { increment: 1 } } });
  return res.status(204).send();
}

// Excluir a conta (pede a senha). Os eventos que a pessoa organiza são
// apagados; nos eventos dos outros ela continua como participante, só que
// sem conta vinculada (o acerto não muda).
export async function excluirConta(req, res) {
  const senha = req.body?.senha;
  if (typeof senha !== "string" || !senha) {
    return res.status(400).json({ error: "Digite sua senha para confirmar" });
  }
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user || !(await bcrypt.compare(senha, user.senha))) {
    return res.status(400).json({ error: "Senha incorreta" });
  }

  await prisma.$transaction([
    prisma.evento.deleteMany({ where: { userId: user.id } }),
    prisma.pessoa.updateMany({ where: { userId: user.id }, data: { userId: null } }),
    prisma.user.delete({ where: { id: user.id } })
  ]);

  return res.status(204).send();
}
