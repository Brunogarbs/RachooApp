// Envio de emails da API.
//
// EMAIL_MODO=site (produção): a API pede ao site na Vercel (APP_URL/api/email)
//   que envie, porque o plano grátis do Render bloqueia SMTP. O pedido leva o
//   segredo EMAIL_SEGREDO, que precisa ser igual nos dois lados.
// EMAIL_MODO=log (padrão, desenvolvimento): o email vai só para o console.

const TEMPO_LIMITE = 15_000;

export function urlDoApp() {
  return (process.env.APP_URL || "http://localhost:5173").replace(/\/+$/, "");
}

export function modoDeEmail() {
  return process.env.EMAIL_MODO === "site" ? "site" : "log";
}

// Problemas de configuração, para o server.js avisar ao subir
export function conferirConfiguracaoDeEmail() {
  const problemas = [];
  if (modoDeEmail() === "site") {
    if (!process.env.APP_URL) problemas.push("APP_URL não definido");
    if ((process.env.EMAIL_SEGREDO || "").length < 32) {
      problemas.push("EMAIL_SEGREDO precisa ter pelo menos 32 caracteres");
    }
  }
  return problemas;
}

export async function enviarEmail(mensagem) {
  if (modoDeEmail() === "log") {
    console.log(`📧 [EMAIL_MODO=log] Para: ${mensagem.para} | ${mensagem.assunto}\n${mensagem.texto}\n`);
    return;
  }

  const destino = `${urlDoApp()}/api/email`;
  let resposta;
  try {
    resposta = await fetch(destino, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-segredo-email": process.env.EMAIL_SEGREDO || ""
      },
      body: JSON.stringify(mensagem),
      redirect: "manual",
      signal: AbortSignal.timeout(TEMPO_LIMITE)
    });
  } catch (err) {
    throw new Error(`não foi possível chamar ${destino} (${err.cause?.code || err.message}). Confira APP_URL.`);
  }

  if (!resposta.ok) {
    // Nunca registre o corpo do email: ele tem o link com o token
    throw new Error(`O site respondeu ${resposta.status} ao pedido de envio de email (${destino}).`);
  }
}

function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

// Só o primeiro nome, e só se parecer nome mesmo: o nome é texto livre e o
// email pode ir para outra pessoa (não pode virar jeito de mandar spam/link).
export function primeiroNome(nome) {
  const primeiro = String(nome || "").trim().split(/\s+/)[0] || "";
  return /^[\p{L}'-]{1,30}$/u.test(primeiro) ? primeiro : null;
}

// Nome de evento sem ponto, barra, dois-pontos ou arroba (ou seja, sem
// endereço): o nome é texto livre e o email vai para outra pessoa.
export function nomeDeEvento(nome) {
  const limpo = String(nome || "").trim();
  return /^[\p{L}\p{N} '’\-!,()#ºª&+]{1,60}$/u.test(limpo) ? limpo : null;
}

// O visual de todos os emails: um título, um pedido e um botão.
// Sempre texto puro e HTML (estilo inline e tabelas: é o que Gmail e Outlook respeitam).
export function montarEmail({ para, nome, assunto, titulo, pedido, botao, link, validade = "", ressalva }) {
  const primeiro = primeiroNome(nome);
  const saudacao = primeiro ? `Olá, ${primeiro}!` : "Olá!";

  const texto = [`${saudacao}\n\n${pedido}`, `${botao}:\n${link}`, validade, ressalva]
    .filter(Boolean)
    .join("\n\n");

  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escaparHtml(assunto)}</title></head>
<body style="margin:0;background:#f2f2f7;font-family:Inter,Helvetica,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #dfe3dc;border-radius:16px">
<tr><td style="padding:24px 28px 18px;border-bottom:3px solid #f5be45;font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#2340d8">Rachoo<span style="font-weight:500"> App</span></td></tr>
<tr><td style="padding:24px 28px 28px;font-size:16px;line-height:1.5">
<h1 style="margin:0 0 12px;font-size:20px">${escaparHtml(titulo)}</h1>
<p style="margin:0 0 20px">${escaparHtml(saudacao)} ${escaparHtml(pedido)}</p>
<a href="${escaparHtml(link)}" style="display:inline-block;background:#2340d8;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:12px">${escaparHtml(botao)}</a>
<p style="margin:20px 0 0;font-size:13px;color:#5d676b">${escaparHtml(validade)} Se o botão não abrir, copie este endereço no navegador:<br><span style="word-break:break-all">${escaparHtml(link)}</span></p>
<p style="margin:16px 0 0;font-size:13px;color:#5d676b">${escaparHtml(ressalva)}</p>
</td></tr></table></td></tr></table>
</body></html>`;

  return { para, assunto, texto, html };
}

export function emailDeConfirmacao({ para, nome, link, horas }) {
  return montarEmail({
    para,
    nome,
    assunto: "Confirme seu email no Rachoo App",
    titulo: "Falta só confirmar seu email",
    pedido: "Para ativar sua conta no Rachoo App, confirme seu email.",
    botao: "Confirmar meu email",
    link,
    validade: `O link vale por ${horas} horas.`,
    ressalva: "Se você não criou esta conta, ignore este email."
  });
}

export function emailDeRedefinicao({ para, nome, link, minutos }) {
  return montarEmail({
    para,
    nome,
    assunto: "Redefinição de senha do Rachoo App",
    titulo: "Vamos criar uma nova senha",
    pedido: "Recebemos um pedido para trocar a senha da sua conta.",
    botao: "Criar nova senha",
    link,
    validade: `O link vale por ${minutos} minutos.`,
    ressalva: "Se você não pediu isso, ignore este email: sua senha continua a mesma."
  });
}

// Convite para um evento. temConta: a pessoa já usa o Rachoo App (só precisa
// abrir o evento) ou ainda precisa criar a conta com este email.
export function emailDeConvite({ para, nome, quemConvida, evento, link, temConta }) {
  const quem = primeiroNome(quemConvida) || "Alguém";
  const onde = nomeDeEvento(evento);
  const noEvento = onde ? `no evento "${onde}"` : "num evento";
  return montarEmail({
    para,
    nome,
    assunto: `${quem} chamou você para dividir as contas no Rachoo App`,
    titulo: temConta ? "Você entrou num evento" : "Você foi convidado para o Rachoo App",
    pedido: temConta
      ? `${quem} adicionou você ${noEvento}. Veja os gastos e quanto cada um deve.`
      : `${quem} adicionou você ${noEvento} para dividir as contas. Crie sua conta com este email e o evento já aparece para você.`,
    botao: temConta ? "Abrir o evento" : "Criar minha conta",
    link,
    ressalva: "Se você não conhece quem convidou, ignore este email."
  });
}

// Lembrete de pagamento. dividas: [{ para, valor }] com o valor já formatado
export function emailDeLembrete({ para, nome, quemLembra, evento, total, dividas, link, temConta }) {
  const quem = primeiroNome(quemLembra) || "Alguém";
  const onde = nomeDeEvento(evento);
  const noEvento = onde ? `no evento "${onde}"` : "num evento do Rachoo App";
  const detalhe = dividas
    .map(d => `${primeiroNome(d.para) || "uma pessoa"}: ${d.valor}`)
    .join("; ");
  return montarEmail({
    para,
    nome,
    assunto: `Lembrete: você tem ${total} para acertar no Rachoo App`,
    titulo: `Falta acertar ${total}`,
    pedido: `${quem} lembrou que você tem ${total} para pagar ${noEvento} (${detalhe}). A chave PIX de quem recebe está no evento.`,
    botao: temConta ? "Ver o que pagar" : "Criar conta e ver o evento",
    link,
    ressalva: "Já pagou? Abra o evento e toque em Já paguei para avisar a galera."
  });
}
