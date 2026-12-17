-- AlterTable
ALTER TABLE "User" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "emailVerificadoEm" TIMESTAMP(3),
ADD COLUMN     "verificacaoEnviadaEm" TIMESTAMP(3),
ADD COLUMN     "verificacaoExpiraEm" TIMESTAMP(3),
ADD COLUMN     "verificacaoTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_verificacaoTokenHash_key" ON "User"("verificacaoTokenHash");

-- Contas que já existiam continuam entrando normalmente
UPDATE "User" SET "emailVerificadoEm" = CURRENT_TIMESTAMP;
