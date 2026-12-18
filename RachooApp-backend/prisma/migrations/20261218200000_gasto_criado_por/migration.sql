-- AlterTable
ALTER TABLE "Gasto" ADD COLUMN     "criadoPorId" TEXT;

-- CreateIndex
CREATE INDEX "Gasto_criadoPorId_idx" ON "Gasto"("criadoPorId");

-- AddForeignKey
ALTER TABLE "Gasto" ADD CONSTRAINT "Gasto_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
