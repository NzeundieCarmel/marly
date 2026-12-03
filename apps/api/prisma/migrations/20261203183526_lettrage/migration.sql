-- AlterTable
ALTER TABLE "MouvementComptable" ADD COLUMN     "lettre" TEXT,
ADD COLUMN     "lettreLe" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "MouvementComptable_dossierId_compte_lettre_idx" ON "MouvementComptable"("dossierId", "compte", "lettre");
