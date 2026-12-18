-- AlterTable
ALTER TABLE "User" ADD COLUMN     "pixChave" TEXT,
ADD COLUMN     "pixTipo" TEXT;


-- Contas que já têm PIX em algum evento: usa o do evento mais recente
UPDATE "User" u
SET "pixTipo" = p."pixTipo", "pixChave" = p."pixChave"
FROM (
  SELECT DISTINCT ON (pe."userId") pe."userId", pe."pixTipo", pe."pixChave"
  FROM "Pessoa" pe
  JOIN "Evento" ev ON ev."id" = pe."eventoId"
  WHERE pe."userId" IS NOT NULL AND pe."pixChave" IS NOT NULL
  ORDER BY pe."userId", ev."createdAt" DESC
) p
WHERE u."id" = p."userId";
