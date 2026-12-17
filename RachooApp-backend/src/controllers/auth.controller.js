import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { emailDeConfirmacao, enviarEmail, urlDoApp } from "../lib/email.js";
import { gerarTokenDeVerificacao, hashDoToken } from "../utils/verificacao.js";
import { emailValido, filtroEmail, normalizarEmail, texto } from "../utils/http.js";

const HORAS_DO_LINK = 24;
// No máximo um email de confirmação por minuto para cada conta
const INTERVALO_ENTRE_EMAILS_MS = 60 * 1000;

function gerarToken(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function respostaAuth(user) {
  return {
    token: gerarToken(user),
    user: { id: user.id, nome: user.nome, email: user.email }
  };
}

// Vincula ao usuário as pessoas cadastradas com o mesmo email em eventos.
// Só para emails confirmados: senão qualquer um veria os eventos de outra
// pessoa só de criar uma conta com o email dela.
async function vincularPessoas(user) {
  if (!user.emailVerificadoEm) return;
  await prisma.pessoa.updateMany({
    where: { email: filtroEmail(user.email), userId: null },
    data: { userId: user.id }
  });
}

function enviouHaPouco(user) {
  return Boolean(user.verificacaoEnviadaEm) &&
    Date.now() - user.verificacaoEnviadaEm.getTime() < INTERVALO_ENTRE_EMAILS_MS;
}

// Gera um link novo (o anterior deixa de valer) e manda o email.
// Devolve false se o envio falhar: a conta existe e dá para pedir outro.
async function enviarConfirmacao(user) {
  const { token, hash } = gerarTokenDeVerificacao();
  const agora = new Date();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      verificacaoTokenHash: hash,
      verificacaoExpiraEm: new Date(agora.getTime() + HORAS_DO_LINK * 60 * 60 * 1000),
      verificacaoEnviadaEm: agora
    }
  });

  const link = `${urlDoApp()}/confirmar-email?token=${token}`;
  try {
    await enviarEmail(emailDeConfirmacao({ para: user.email, nome: user.nome, link, horas: HORAS_DO_LINK }));
    return true;
  } catch (err) {
    console.error(`Email de confirmação não enviado: ${err.message}`);
    return false;
  }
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

  const senhaHash = await bcrypt.hash(senha, 10);
  const existente = await prisma.user.findFirst({ where: { email: filtroEmail(email) } });

  let user;
  if (existente?.emailVerificadoEm) {
    return res.status(409).json({ error: "Email já cadastrado" });
  } else if (existente) {
    // Conta nunca confirmada: quem tem acesso ao email pode refazer o cadastro
    // (assim ninguém "segura" o email de outra pessoa). Ela não vê nada antes
    // de confirmar, então não há o que perder.
    user = await prisma.user.update({
      where: { id: existente.id },
      data: { nome, senha: senhaHash }
    });
  } else {
    user = await prisma.user.create({
      data: { nome, email, senha: senhaHash }
    });
  }

  // Refazer o cadastro não pode virar jeito de lotar a caixa de alguém
  const emailEnviado = enviouHaPouco(user) ? true : await enviarConfirmacao(user);

  return res.status(201).json({ email: user.email, emailEnviado });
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

  // Só depois de conferir a senha, para não revelar quais emails têm conta
  if (!user.emailVerificadoEm) {
    return res.status(403).json({
      error: "Confirme seu email pelo link que enviamos antes de entrar.",
      codigo: "email_nao_confirmado"
    });
  }

  await vincularPessoas(user);

  return res.json(respostaAuth(user));
}

// O link do email leva ao site, que pede a senha: só quem criou a conta a
// ativa, e já sai logado.
export async function confirmarEmail(req, res) {
  const token = texto(req.body?.token);
  const senha = req.body?.senha;

  if (!token || typeof senha !== "string") {
    return res.status(400).json({ error: "Token e senha são obrigatórios" });
  }

  const user = await prisma.user.findUnique({ where: { verificacaoTokenHash: hashDoToken(token) } });
  if (!user || !user.verificacaoExpiraEm || user.verificacaoExpiraEm < new Date()) {
    return res.status(400).json({
      error: "Link inválido ou expirado. Entre com seu email e senha para pedir outro.",
      codigo: "token_invalido"
    });
  }

  if (!(await bcrypt.compare(senha, user.senha))) {
    return res.status(401).json({ error: "Senha incorreta" });
  }

  const confirmado = await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerificadoEm: user.emailVerificadoEm ?? new Date(),
      verificacaoTokenHash: null,
      verificacaoExpiraEm: null
    }
  });

  await vincularPessoas(confirmado);

  return res.json(respostaAuth(confirmado));
}

// Sempre 202, exista ou não a conta: não revela quais emails estão cadastrados
export async function reenviarConfirmacao(req, res) {
  const email = normalizarEmail(req.body?.email);

  if (emailValido(email)) {
    const user = await prisma.user.findFirst({ where: { email: filtroEmail(email) } });
    if (user && !user.emailVerificadoEm && !enviouHaPouco(user)) {
      await enviarConfirmacao(user);
    }
  }

  return res.status(202).json({ ok: true });
}
