-- CreateEnum
CREATE TYPE "StatutLigneReleve" AS ENUM ('A_RAPPROCHER', 'RAPPROCHEE', 'PASSEE', 'IGNOREE');

-- AlterEnum
ALTER TYPE "OrigineEcriture" ADD VALUE 'BANQUE';

-- CreateTable
CREATE TABLE "ReleveBancaire" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "compte" TEXT NOT NULL,
    "banque" TEXT,
    "nomFichier" TEXT,
    "du" TIMESTAMP(3) NOT NULL,
    "au" TIMESTAMP(3) NOT NULL,
    "soldeFinal" INTEGER,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReleveBancaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneReleve" (
    "id" TEXT NOT NULL,
    "releveId" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "libelle" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "empreinte" TEXT NOT NULL,
    "statut" "StatutLigneReleve" NOT NULL DEFAULT 'A_RAPPROCHER',
    "mouvementId" TEXT,
    "traiteLe" TIMESTAMP(3),

    CONSTRAINT "LigneReleve_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReleveBancaire_dossierId_creeLe_idx" ON "ReleveBancaire"("dossierId", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "LigneReleve_mouvementId_key" ON "LigneReleve"("mouvementId");

-- CreateIndex
CREATE INDEX "LigneReleve_releveId_date_idx" ON "LigneReleve"("releveId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "LigneReleve_dossierId_empreinte_key" ON "LigneReleve"("dossierId", "empreinte");

-- AddForeignKey
ALTER TABLE "ReleveBancaire" ADD CONSTRAINT "ReleveBancaire_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneReleve" ADD CONSTRAINT "LigneReleve_releveId_fkey" FOREIGN KEY ("releveId") REFERENCES "ReleveBancaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;
