import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { emailValido, filtroEmail, normalizarEmail, texto } from "../utils/http.js";

function gerarToken(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function respostaAuth(user) {
  return {
    token: gerarToken(user),
    user: { id: user.id, nome: user.nome, email: user.email }
  };
}

// Vincula ao usuário as pessoas cadastradas com o mesmo email em eventos
async function vincularPessoas(user) {
  await prisma.pessoa.updateMany({
    where: { email: filtroEmail(user.email), userId: null },
    data: { userId: user.id }
  });
}

export async function register(req, res) {
  const nome = texto(req.body?.nome);
  const email = normalizarEmail(req.body?.email);
  const senha = req.body?.senha;

  if (!nome || !email || typeof senha !== "string") {
    return res.status(400).json({ error: "Nome, email e senha são obrigatórios" });
  }
  if (!emailValido(email)) {
    return res.status(400).json({ error: "Email inválido" });
  }
  if (senha.length < 6) {
    return res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres" });
  }

  const existente = await prisma.user.findFirst({ where: { email: filtroEmail(email) } });
  if (existente) {
    return res.status(409).json({ error: "Email já cadastrado" });
  }

  const senhaHash = await bcrypt.hash(senha, 10);
  const user = await prisma.user.create({
    data: { nome, email, senha: senhaHash }
  });

  await vincularPessoas(user);

  return res.status(201).json(respostaAuth(user));
}

export async function login(req, res) {
  const email = normalizarEmail(req.body?.email);
  const senha = req.body?.senha;

  if (!email || typeof senha !== "string") {
    return res.status(400).json({ error: "Email e senha são obrigatórios" });
  }

  const user = await prisma.user.findFirst({ where: { email: filtroEmail(email) } });
  if (!user || !(await bcrypt.compare(senha, user.senha))) {
    return res.status(401).json({ error: "Email ou senha inválidos" });
  }

  await vincularPessoas(user);

  return res.json(respostaAuth(user));
}
