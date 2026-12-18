import { prisma } from "../lib/prisma.js";
import { chavesVapid, endpointPermitido } from "../services/push.service.js";

const MAXIMO_APARELHOS = 10;
const base64url = v => typeof v === "string" && /^[A-Za-z0-9_-]+=*$/.test(v) && v.length <= 200;

// GET /push/chave -> chave pública VAPID (o navegador precisa dela para se inscrever)
export async function chavePublica(req, res) {
  const { publicKey } = await chavesVapid();
  return res.json({ chave: publicKey });
}

// POST /push/inscrever  { endpoint, keys: { p256dh, auth } }  (o PushSubscription do navegador)
export async function inscrever(req, res) {
  const endpoint = req.body?.endpoint;
  const { p256dh, auth } = req.body?.keys ?? {};
  if (typeof endpoint !== "string" || endpoint.length > 1000 || !endpointPermitido(endpoint)) {
    return res.status(400).json({ error: "Serviço de notificação não suportado" });
  }
  if (!base64url(p256dh) || !base64url(auth)) {
    return res.status(400).json({ error: "Inscrição inválida" });
  }

  // Mesmo navegador com outra conta: a inscrição passa a ser da conta atual
  await prisma.pushInscricao.upsert({
    where: { endpoint },
    create: { endpoint, p256dh, auth, userId: req.userId },
    update: { p256dh, auth, userId: req.userId }
  });

  // Limite de aparelhos por conta: apaga os mais antigos
  const antigos = await prisma.pushInscricao.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: "desc" },
    skip: MAXIMO_APARELHOS,
    select: { id: true }
  });
  if (antigos.length) {
    await prisma.pushInscricao.deleteMany({ where: { id: { in: antigos.map(a => a.id) } } });
  }

  return res.status(201).json({ ok: true });
}

// DELETE /push/inscrever  { endpoint }  (desligar neste aparelho)
export async function cancelar(req, res) {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint === "string") {
    await prisma.pushInscricao.deleteMany({ where: { endpoint, userId: req.userId } });
  }
  return res.status(204).send();
}
