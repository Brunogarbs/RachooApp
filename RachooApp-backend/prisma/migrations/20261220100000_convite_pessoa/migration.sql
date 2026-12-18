-- Link de convite individual por pessoa
ALTER TABLE "Pessoa" ADD COLUMN "conviteToken" TEXT;

CREATE UNIQUE INDEX "Pessoa_conviteToken_key" ON "Pessoa"("conviteToken");
