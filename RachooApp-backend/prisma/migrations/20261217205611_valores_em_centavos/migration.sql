-- Valores em dinheiro passam de Float (reais) para Int (centavos).
-- Converte os dados existentes em vez de recriar as colunas, sem perda.

ALTER TABLE "Gasto" RENAME COLUMN "valor" TO "valorCentavos";
ALTER TABLE "Gasto" ALTER COLUMN "valorCentavos" TYPE INTEGER USING ROUND("valorCentavos" * 100)::INTEGER;

ALTER TABLE "Divisao" RENAME COLUMN "valor" TO "valorCentavos";
ALTER TABLE "Divisao" ALTER COLUMN "valorCentavos" TYPE INTEGER USING ROUND("valorCentavos" * 100)::INTEGER;

ALTER TABLE "Pagamento" RENAME COLUMN "valor" TO "valorCentavos";
ALTER TABLE "Pagamento" ALTER COLUMN "valorCentavos" TYPE INTEGER USING ROUND("valorCentavos" * 100)::INTEGER;
