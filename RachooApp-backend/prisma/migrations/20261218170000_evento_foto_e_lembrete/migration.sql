-- AlterTable
ALTER TABLE "Evento" ADD COLUMN     "descricao" TEXT,
ADD COLUMN     "fotoAtualizadaEm" TIMESTAMP(3),
ADD COLUMN     "icone" TEXT;

-- AlterTable
ALTER TABLE "Pessoa" ADD COLUMN     "lembreteEnviadoEm" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "EventoFoto" (
    "eventoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "dados" BYTEA NOT NULL,

    CONSTRAINT "EventoFoto_pkey" PRIMARY KEY ("eventoId")
);

-- AddForeignKey
ALTER TABLE "EventoFoto" ADD CONSTRAINT "EventoFoto_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "Evento"("id") ON DELETE CASCADE ON UPDATE CASCADE;
