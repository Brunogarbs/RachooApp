import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { assinarToken } from "../middlewares/auth.middleware.js";
import { verificarTokenGoogle } from "../lib/google.js";
import { emailDeConfirmacao, emailDeRedefinicao, enviarEmail, urlDoApp } from "../lib/email.js";
import { codigoConviteValido, gerarTokenDeVerificacao, hashDoToken } from "../utils/verificacao.js";
import { emailValido, filtroEmail, normalizarEmail, texto, erroSenha } from "../utils/http.js";
import { completarPixDaConta } from "../services/pixConta.service.js";

const HORAS_DO_LINK = 24;
const MINUTOS_DO_RESET = 60;
// No máximo um email de confirmação por minuto para cada conta
const INTERVALO_ENTRE_EMAILS_MS = 60 * 1000;

// Hash de uma senha qualquer: o login confere contra ele quando o email não
// existe, para a resposta demorar o mesmo e não revelar quem tem conta
const HASH_FALSO = bcrypt.hashSync("senha-que-ninguem-usa-0", 10);

export function respostaAuth(user) {
  return {
    token: assinarToken(user),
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
  await completarPixDaConta(user.id);
}

function enviouHaPouco(user, campo = "verificacaoEnviadaEm") {
  return Boolean(user[campo]) && Date.now() - user[campo].getTime() < INTERVALO_ENTRE_EMAILS_MS;
}

// Gera um link novo (o anterior deixa de valer) e manda o email.
// Devolve false se o envio falhar: a conta existe e dá para pedir outro.
// convite: código do link de convite que trouxe a pessoa; depois de
// confirmar, o site a leva de volta para ele.
async function enviarConfirmacao(user, convite) {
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

  let link = `${urlDoApp()}/confirmar-email?token=${token}`;
  if (codigoConviteValido(convite)) link += `&convite=${convite}`;
  try {
    await enviarEmail(emailDeConfirmacao({ para: user.email, nome: user.nome, link, horas: HORAS_DO_LINK }));
    return true;
  } catch (err) {
    console.error(`Email de confirmação não enviado: ${err.message}`);
    return false;
  }
}

const ERRO_ACEITE = "Para criar a conta, confirme que tem 18 anos ou mais e aceita os Termos de uso e a Política de privacidade";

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
  if (erroSenha(senha)) {
    return res.status(400).json({ error: erroSenha(senha) });
  }
  if (req.body?.aceiteTermos !== true) {
    return res.status(400).json({ error: ERRO_ACEITE });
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
      data: { nome, senha: senhaHash, termosAceitosEm: new Date() }
    });
  } else {
    user = await prisma.user.create({
      data: { nome, email, senha: senhaHash, termosAceitosEm: new Date() }
    });
  }

  // Refazer o cadastro não pode virar jeito de lotar a caixa de alguém
  const emailEnviado = enviouHaPouco(user) ? true : await enviarConfirmacao(user, req.body?.convite);

  return res.status(201).json({ email: user.email, emailEnviado });
}

export async function login(req, res) {
  const email = normalizarEmail(req.body?.email);
  const senha = req.body?.senha;

  if (!email || typeof senha !== "string") {
    return res.status(400).json({ error: "Email e senha são obrigatórios" });
  }

  const user = await prisma.user.findFirst({ where: { email: filtroEmail(email) } });
  const senhaCerta = await bcrypt.compare(senha, user?.senha ?? HASH_FALSO);
  if (!user || !senhaCerta) {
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

  if (!(await bcrypt.compare(senha, user.senha ?? HASH_FALSO))) {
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
      await enviarConfirmacao(user, req.body?.convite);
    }
  }

  return res.status(202).json({ ok: true });
}

// Sempre 202, exista ou não a conta. Vale também para conta sem email
// confirmado: o link chega no email, então confirma ele junto.
export async function esqueciSenha(req, res) {
  const email = normalizarEmail(req.body?.email);

  if (emailValido(email)) {
    const user = await prisma.user.findFirst({ where: { email: filtroEmail(email) } });
    if (user && !enviouHaPouco(user, "resetSenhaEnviadoEm")) {
      const { token, hash } = gerarTokenDeVerificacao();
      const agora = new Date();
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetSenhaTokenHash: hash,
          resetSenhaExpiraEm: new Date(agora.getTime() + MINUTOS_DO_RESET * 60 * 1000),
          resetSenhaEnviadoEm: agora
        }
      });
      const link = `${urlDoApp()}/redefinir-senha?token=${token}`;
      try {
        await enviarEmail(emailDeRedefinicao({ para: user.email, nome: user.nome, link, minutos: MINUTOS_DO_RESET }));
      } catch (err) {
        console.error(`Email de redefinição de senha não enviado: ${err.message}`);
      }
    }
  }

  return res.status(202).json({ ok: true });
}

export async function redefinirSenha(req, res) {
  const token = texto(req.body?.token);
  const senha = req.body?.senha;

  if (!token || typeof senha !== "string") {
    return res.status(400).json({ error: "Token e nova senha são obrigatórios" });
  }
  if (erroSenha(senha)) {
    return res.status(400).json({ error: erroSenha(senha) });
  }

  const user = await prisma.user.findUnique({ where: { resetSenhaTokenHash: hashDoToken(token) } });
  if (!user || !user.resetSenhaExpiraEm || user.resetSenhaExpiraEm < new Date()) {
    return res.status(400).json({
      error: "Link inválido ou expirado. Peça outro em \"Esqueci minha senha\".",
      codigo: "token_invalido"
    });
  }

  const atualizado = await prisma.user.update({
    where: { id: user.id },
    data: {
      senha: await bcrypt.hash(senha, 10),
      // Quem roubou a senha antiga (ou um token) perde o acesso
      tokenVersao: { increment: 1 },
      resetSenhaTokenHash: null,
      resetSenhaExpiraEm: null,
      // O link chegou pelo email: ele está confirmado
      emailVerificadoEm: user.emailVerificadoEm ?? new Date(),
      verificacaoTokenHash: null,
      verificacaoExpiraEm: null
    }
  });
  await prisma.pushInscricao.deleteMany({ where: { userId: user.id } });

  await vincularPessoas(atualizado);

  return res.json(respostaAuth(atualizado));
}

// Entrar (ou criar a conta) com o Google. O Google já confirmou o email, então
// a conta sai confirmada. convite: código do link que trouxe a pessoa (o site
// leva de volta para ele).
export async function entrarComGoogle(req, res) {
  const google = await verificarTokenGoogle(req.body?.credencial);
  const email = normalizarEmail(google.email);

  let user = await prisma.user.findUnique({ where: { googleId: google.googleId } })
    ?? await prisma.user.findFirst({ where: { email: filtroEmail(email) } });
  let novo = false;

  if (!user) {
    // Conta nova: o site mostra o aviso de idade e Termos junto do botão
    if (req.body?.aceiteTermos !== true) {
      return res.status(400).json({ error: ERRO_ACEITE });
    }
    novo = true;
    user = await prisma.user.create({
      data: {
        nome: google.nome || email.split("@")[0],
        email,
        senha: null,
        googleId: google.googleId,
        emailVerificadoEm: new Date(),
        termosAceitosEm: new Date()
      }
    });
  } else if (!user.googleId || !user.emailVerificadoEm) {
    const nuncaConfirmada = !user.emailVerificadoEm;
    if (nuncaConfirmada && req.body?.aceiteTermos !== true) {
      return res.status(400).json({ error: ERRO_ACEITE });
    }
    if (user.googleId && user.googleId !== google.googleId) {
      return res.status(409).json({ error: "Este email já está ligado a outra conta Google" });
    }
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: google.googleId,
        // Conta nunca confirmada: a senha foi criada por quem não provou ser
        // dono do email (pode ser outra pessoa). Ela deixa de valer.
        ...(!user.emailVerificadoEm && {
          senha: null,
          emailVerificadoEm: new Date(),
          verificacaoTokenHash: null,
          verificacaoExpiraEm: null,
          tokenVersao: { increment: 1 },
          termosAceitosEm: new Date()
        })
      }
    });
    if (nuncaConfirmada) await prisma.pushInscricao.deleteMany({ where: { userId: user.id } });
  } else if (user.googleId !== google.googleId) {
    return res.status(409).json({ error: "Este email já está ligado a outra conta Google" });
  }

  await vincularPessoas(user);

  return res.json({ ...respostaAuth(user), novo });
}
