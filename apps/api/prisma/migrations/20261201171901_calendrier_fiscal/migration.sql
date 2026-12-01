-- CreateEnum
CREATE TYPE "CentreImpots" AS ENUM ('DGE', 'CIME', 'CDI');

-- CreateEnum
CREATE TYPE "TypeObligation" AS ENUM ('MENSUELLE', 'CNPS', 'DSF', 'IGS');

-- AlterTable
ALTER TABLE "Dossier" ADD COLUMN     "centreImpots" "CentreImpots" NOT NULL DEFAULT 'CDI',
ADD COLUMN     "tauxAcompte" DECIMAL(4,2) NOT NULL DEFAULT 2.2;

-- CreateTable
CREATE TABLE "DeclarationFiscale" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "type" "TypeObligation" NOT NULL,
    "periode" TEXT NOT NULL,
    "montant" INTEGER,
    "declareeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "declareeParId" TEXT NOT NULL,

    CONSTRAINT "DeclarationFiscale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeclarationFiscale_dossierId_type_periode_key" ON "DeclarationFiscale"("dossierId", "type", "periode");

-- AddForeignKey
ALTER TABLE "DeclarationFiscale" ADD CONSTRAINT "DeclarationFiscale_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
