import { PrismaClient } from "@prisma/client";

// Instância única do Prisma para toda a aplicação
// (várias instâncias abrem vários pools de conexão com o banco).
// O token do link de convite de cada pessoa só sai quando pedido
// explicitamente (omit: { conviteToken: false }): só o organizador o vê.
export const prisma = new PrismaClient({
  omit: { pessoa: { conviteToken: true } }
});
