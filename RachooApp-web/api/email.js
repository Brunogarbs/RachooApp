// Função da Vercel que envia por SMTP (Gmail) os emails que a API pede.
// O plano grátis do Render bloqueia SMTP, então a API chama esta rota por
// HTTPS com o segredo EMAIL_SEGREDO. Nunca registre o corpo: tem link com token.
import { createHash, timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";

const TEMPO_LIMITE = 15_000;
const TAMANHO_MAXIMO = 100_000;

function iguais(a, b) {
  const resumo = texto => createHash("sha256").update(texto).digest();
  return timingSafeEqual(resumo(a), resumo(b));
}

export function pedidoDaApi(segredoRecebido, segredo = process.env.EMAIL_SEGREDO || "") {
  return segredo.length >= 32 && iguais(String(segredoRecebido || ""), segredo);
}

// Um destinatário só, sem quebra de linha no assunto
export function lerMensagem(dados) {
  if (typeof dados !== "object" || dados === null) return null;
  const { para, assunto, texto, html } = dados;
  if (typeof para !== "string" || para.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+$/.test(para)) return null;
  if (typeof assunto !== "string" || !assunto || assunto.length > 200 || /[\r\n]/.test(assunto)) return null;
  if (typeof texto !== "string" || !texto || texto.length > TAMANHO_MAXIMO) return null;
  if (html != null && (typeof html !== "string" || html.length > TAMANHO_MAXIMO)) return null;
  return { para, assunto, texto, html: html || undefined };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido" });
  }
  if (!pedidoDaApi(req.headers["x-segredo-email"])) {
    return res.status(401).json({ error: "Não autorizado" });
  }

  const mensagem = lerMensagem(req.body);
  if (!mensagem) return res.status(400).json({ error: "Mensagem inválida" });

  const usuario = process.env.EMAIL_USUARIO;
  const senha = process.env.EMAIL_SENHA;
  if (!usuario || !senha) {
    console.error("EMAIL_USUARIO e EMAIL_SENHA não configurados.");
    return res.status(422).json({ error: "Envio de email não configurado" });
  }

  const servidor = process.env.EMAIL_SERVIDOR || "smtp.gmail.com";
  const porta = Number(process.env.EMAIL_PORTA || 465);
  const correio = nodemailer.createTransport({
    host: servidor,
    port: porta,
    secure: porta === 465,
    requireTLS: porta !== 465 && servidor !== "localhost",
    auth: { user: usuario, pass: senha },
    connectionTimeout: TEMPO_LIMITE,
    greetingTimeout: TEMPO_LIMITE,
    socketTimeout: TEMPO_LIMITE,
    disableFileAccess: true,
    disableUrlAccess: true
  });

  try {
    await correio.sendMail({
      from: { name: "Rachoo App", address: process.env.EMAIL_REMETENTE || usuario },
      to: mensagem.para,
      subject: mensagem.assunto,
      text: mensagem.texto,
      html: mensagem.html
    });
    return res.status(204).end();
  } catch (erro) {
    console.error(`Email não enviado: ${erro.code ?? "erro"} ${erro.responseCode ?? ""}`);
    return erro.code === "EAUTH" || (erro.responseCode ?? 0) >= 500
      ? res.status(422).json({ error: "O servidor de email recusou" })
      : res.status(502).json({ error: "O servidor de email não respondeu" });
  }
}
