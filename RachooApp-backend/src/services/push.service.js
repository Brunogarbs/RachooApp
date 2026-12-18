import { generateVAPIDKeys, sendNotification } from "web-push";
import { prisma } from "../lib/prisma.js";

// Web Push. As chaves VAPID vêm de VAPID_PUBLICA/VAPID_PRIVADA ou, se não
// houver, são geradas uma vez e guardadas no banco (assim ninguém precisa
// criar e colar segredo nenhum).
let chaves = null;

export async function chavesVapid() {
  if (chaves) return chaves;
  if (process.env.VAPID_PUBLICA && process.env.VAPID_PRIVADA) {
    chaves = { publicKey: process.env.VAPID_PUBLICA, privateKey: process.env.VAPID_PRIVADA };
    return chaves;
  }
  const novas = generateVAPIDKeys();
  // skipDuplicates: se duas instâncias gerarem juntas, vale a que gravou antes
  await prisma.configuracao.createMany({
    data: [
      { chave: "vapid_publica", valor: novas.publicKey },
      { chave: "vapid_privada", valor: novas.privateKey }
    ],
    skipDuplicates: true
  });
  const salvas = await prisma.configuracao.findMany({ where: { chave: { in: ["vapid_publica", "vapid_privada"] } } });
  const valor = nome => salvas.find(c => c.chave === nome)?.valor;
  chaves = { publicKey: valor("vapid_publica"), privateKey: valor("vapid_privada") };
  return chaves;
}

// O servidor só manda push para serviços de push conhecidos (o endpoint vem
// do navegador do usuário; sem essa lista, daria para usar a API para fazer
// requisições a qualquer endereço).
const SERVICOS_PUSH = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/
];

export function endpointPermitido(endpoint) {
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  const extras = (process.env.PUSH_HOSTS_EXTRA || "").split(",").map(h => h.trim()).filter(Boolean);
  if (extras.includes(url.host)) return true;
  return url.protocol === "https:" && !url.port && SERVICOS_PUSH.some(r => r.test(url.hostname));
}

// Manda a notificação para todos os aparelhos dessas contas. Nunca lança:
// notificação é extra, não pode atrapalhar a ação principal.
export async function notificar(userIds, { titulo, corpo, url, tag }) {
  try {
    const ids = [...new Set(userIds.filter(Boolean))];
    if (!ids.length) return;
    const inscricoes = await prisma.pushInscricao.findMany({ where: { userId: { in: ids } } });
    if (!inscricoes.length) return;

    const { publicKey, privateKey } = await chavesVapid();
    const assunto = process.env.APP_URL?.startsWith("https://") ? process.env.APP_URL : "https://rachoo-app.vercel.app";
    const payload = JSON.stringify({ titulo, corpo, url, tag });

    await Promise.all(inscricoes.map(async i => {
      try {
        await sendNotification(
          { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
          payload,
          { vapidDetails: { subject: assunto, publicKey, privateKey }, TTL: 60 * 60 * 24, timeout: 10000, urgency: "normal" }
        );
      } catch (err) {
        // 404/410: o aparelho cancelou a inscrição; apaga
        if (err.statusCode === 404 || err.statusCode === 410) {
          await prisma.pushInscricao.deleteMany({ where: { id: i.id } });
        } else {
          console.error(`Push não enviado: ${err.statusCode ?? ""} ${err.message}`);
        }
      }
    }));
  } catch (err) {
    console.error(`Push não enviado: ${err.message}`);
  }
}

// Contas do evento (pessoas vinculadas), menos quem fez a ação
export async function contasDoEvento(eventoId, exceto) {
  const pessoas = await prisma.pessoa.findMany({
    where: { eventoId, userId: { not: null } },
    select: { userId: true }
  });
  return pessoas.map(p => p.userId).filter(id => id !== exceto);
}
