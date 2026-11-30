-- CreateEnum
CREATE TYPE "NatureMouvementCaisse" AS ENUM ('DEPENSE', 'APPORT', 'RETRAIT_GERANT', 'VERSEMENT_BANQUE', 'RETRAIT_BANQUE');

-- CreateTable
CREATE TABLE "MouvementCaisse" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "nature" "NatureMouvementCaisse" NOT NULL,
    "entree" BOOLEAN NOT NULL,
    "compte" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MouvementCaisse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MouvementCaisse_sessionId_idx" ON "MouvementCaisse"("sessionId");

-- AddForeignKey
ALTER TABLE "MouvementCaisse" ADD CONSTRAINT "MouvementCaisse_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SessionCaisse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
