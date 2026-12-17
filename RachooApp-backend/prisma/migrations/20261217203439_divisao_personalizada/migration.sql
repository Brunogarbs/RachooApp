-- AlterTable
ALTER TABLE "Divisao" ADD COLUMN     "percentual" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Gasto" ADD COLUMN     "tipoDivisao" TEXT NOT NULL DEFAULT 'igual';
