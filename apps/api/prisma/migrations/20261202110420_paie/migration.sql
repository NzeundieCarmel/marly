-- CreateEnum
CREATE TYPE "StatutBulletin" AS ENUM ('VALIDE', 'ANNULE');

-- AlterEnum
ALTER TYPE "OrigineEcriture" ADD VALUE 'PAIE';

-- AlterTable
ALTER TABLE "Dossier" ADD COLUMN     "tauxAccidentsTravail" DECIMAL(4,2) NOT NULL DEFAULT 1.75,
ADD COLUMN     "tauxPrestationsFamiliales" DECIMAL(4,2) NOT NULL DEFAULT 7;

-- CreateTable
CREATE TABLE "Salarie" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "poste" TEXT,
    "matricule" TEXT,
    "numeroCnps" TEXT,
    "dateEmbauche" TIMESTAMP(3) NOT NULL,
    "salaireBase" INTEGER NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Salarie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BulletinPaie" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "salarieId" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "statut" "StatutBulletin" NOT NULL DEFAULT 'VALIDE',
    "salarieFige" JSONB NOT NULL,
    "calcul" JSONB NOT NULL,
    "brutTotal" INTEGER NOT NULL,
    "netAPayer" INTEGER NOT NULL,
    "cnps" INTEGER NOT NULL,
    "impots" INTEGER NOT NULL,
    "coutTotal" INTEGER NOT NULL,
    "ecritureId" TEXT,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "annuleLe" TIMESTAMP(3),

    CONSTRAINT "BulletinPaie_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Salarie_dossierId_actif_idx" ON "Salarie"("dossierId", "actif");

-- CreateIndex
CREATE INDEX "BulletinPaie_dossierId_periode_idx" ON "BulletinPaie"("dossierId", "periode");

-- CreateIndex
CREATE UNIQUE INDEX "BulletinPaie_salarieId_periode_key" ON "BulletinPaie"("salarieId", "periode");

-- AddForeignKey
ALTER TABLE "Salarie" ADD CONSTRAINT "Salarie_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BulletinPaie" ADD CONSTRAINT "BulletinPaie_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BulletinPaie" ADD CONSTRAINT "BulletinPaie_salarieId_fkey" FOREIGN KEY ("salarieId") REFERENCES "Salarie"("id") ON DELETE CASCADE ON UPDATE CASCADE;
