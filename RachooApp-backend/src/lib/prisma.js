import { PrismaClient } from "@prisma/client";

// Instância única do Prisma para toda a aplicação
// (várias instâncias abrem vários pools de conexão com o banco).
export const prisma = new PrismaClient();
