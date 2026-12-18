-- CreateTable
CREATE TABLE "Comprovante" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "dados" BYTEA NOT NULL,
    "eventoId" TEXT NOT NULL,
    "gastoId" TEXT,
    "pagamentoId" TEXT,
    "enviadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Comprovante_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Comprovante_gastoId_idx" ON "Comprovante"("gastoId");

-- CreateIndex
CREATE INDEX "Comprovante_pagamentoId_idx" ON "Comprovante"("pagamentoId");

-- AddForeignKey
ALTER TABLE "Comprovante" ADD CONSTRAINT "Comprovante_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "Evento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comprovante" ADD CONSTRAINT "Comprovante_gastoId_fkey" FOREIGN KEY ("gastoId") REFERENCES "Gasto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comprovante" ADD CONSTRAINT "Comprovante_pagamentoId_fkey" FOREIGN KEY ("pagamentoId") REFERENCES "Pagamento"("id") ON DELETE CASCADE ON UPDATE CASCADE;
