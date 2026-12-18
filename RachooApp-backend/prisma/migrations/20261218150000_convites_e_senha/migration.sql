-- Recuperação de senha
ALTER TABLE "User" ADD COLUMN     "resetSenhaEnviadoEm" TIMESTAMP(3),
ADD COLUMN     "resetSenhaExpiraEm" TIMESTAMP(3),
ADD COLUMN     "resetSenhaTokenHash" TEXT;

CREATE UNIQUE INDEX "User_resetSenhaTokenHash_key" ON "User"("resetSenhaTokenHash");

-- Link de convite: eventos existentes ganham um código
ALTER TABLE "Evento" ADD COLUMN     "codigoConvite" TEXT;
UPDATE "Evento" SET "codigoConvite" = substr(md5(random()::text || "id"), 1, 12);
ALTER TABLE "Evento" ALTER COLUMN "codigoConvite" SET NOT NULL;

CREATE UNIQUE INDEX "Evento_codigoConvite_key" ON "Evento"("codigoConvite");

-- Email da pessoa passa a ser opcional
ALTER TABLE "Pessoa" ADD COLUMN     "conviteEnviadoEm" TIMESTAMP(3),
ALTER COLUMN "email" DROP NOT NULL;
