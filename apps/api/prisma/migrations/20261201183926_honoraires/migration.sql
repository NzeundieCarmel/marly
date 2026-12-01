-- CreateEnum
CREATE TYPE "PeriodiciteHonoraires" AS ENUM ('MENSUELLE', 'TRIMESTRIELLE', 'ANNUELLE');

-- CreateEnum
CREATE TYPE "StatutHonoraires" AS ENUM ('EMISE', 'ANNULEE');

-- CreateTable
CREATE TABLE "LettreMission" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "cabinetId" TEXT NOT NULL,
    "montantHt" INTEGER NOT NULL,
    "periodicite" "PeriodiciteHonoraires" NOT NULL,
    "avecTva" BOOLEAN NOT NULL DEFAULT true,
    "missions" TEXT,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LettreMission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureHonoraires" (
    "id" TEXT NOT NULL,
    "cabinetId" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "periode" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "montantHt" INTEGER NOT NULL,
    "tva" INTEGER NOT NULL,
    "totalTtc" INTEGER NOT NULL,
    "montantRegle" INTEGER NOT NULL DEFAULT 0,
    "statut" "StatutHonoraires" NOT NULL DEFAULT 'EMISE',
    "dateEmission" TIMESTAMP(3) NOT NULL,
    "dateEcheance" TIMESTAMP(3) NOT NULL,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FactureHonoraires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReglementHonoraires" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "montant" INTEGER NOT NULL,
    "mode" "ModeReglement" NOT NULL,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReglementHonoraires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompteurHonoraires" (
    "cabinetId" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "dernier" INTEGER NOT NULL,

    CONSTRAINT "CompteurHonoraires_pkey" PRIMARY KEY ("cabinetId","annee")
);

-- CreateIndex
CREATE UNIQUE INDEX "LettreMission_dossierId_key" ON "LettreMission"("dossierId");

-- CreateIndex
CREATE INDEX "LettreMission_cabinetId_actif_idx" ON "LettreMission"("cabinetId", "actif");

-- CreateIndex
CREATE INDEX "FactureHonoraires_cabinetId_statut_idx" ON "FactureHonoraires"("cabinetId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "FactureHonoraires_cabinetId_numero_key" ON "FactureHonoraires"("cabinetId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "FactureHonoraires_dossierId_periode_key" ON "FactureHonoraires"("dossierId", "periode");

-- CreateIndex
CREATE INDEX "ReglementHonoraires_factureId_idx" ON "ReglementHonoraires"("factureId");

-- AddForeignKey
ALTER TABLE "LettreMission" ADD CONSTRAINT "LettreMission_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureHonoraires" ADD CONSTRAINT "FactureHonoraires_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReglementHonoraires" ADD CONSTRAINT "ReglementHonoraires_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "FactureHonoraires"("id") ON DELETE CASCADE ON UPDATE CASCADE;
