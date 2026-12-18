import { prisma } from "../lib/prisma.js";
import { registrarMudancasPessoa } from "./historico.service.js";

// A chave PIX é da conta: vale em todos os eventos em que a pessoa está.

// Ao entrar num evento (ou ser vinculada), quem ainda não tem PIX naquele
// evento recebe o da conta
export async function completarPixDaConta(userId) {
  if (!userId) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { pixTipo: true, pixChave: true } });
  if (!user?.pixChave) return;
  await prisma.pessoa.updateMany({
    where: { userId, pixChave: null },
    data: { pixTipo: user.pixTipo, pixChave: user.pixChave }
  });
}

// Trocar a chave da conta troca em todos os eventos (cada troca vai para o
// histórico do evento, para o grupo ver)
export async function aplicarPixDaConta(userId, { pixTipo, pixChave }) {
  await prisma.user.update({ where: { id: userId }, data: { pixTipo, pixChave } });
  const pessoas = await prisma.pessoa.findMany({ where: { userId } });
  for (const antes of pessoas) {
    if (antes.pixTipo === pixTipo && antes.pixChave === pixChave) continue;
    const depois = await prisma.pessoa.update({ where: { id: antes.id }, data: { pixTipo, pixChave } });
    await registrarMudancasPessoa(antes, depois, userId);
  }
}
