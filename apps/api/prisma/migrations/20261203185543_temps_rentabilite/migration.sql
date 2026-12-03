-- AlterTable
ALTER TABLE "Cabinet" ADD COLUMN     "coutHoraire" INTEGER NOT NULL DEFAULT 5000;

-- CreateTable
CREATE TABLE "TempsPasse" (
    "id" TEXT NOT NULL,
    "cabinetId" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "auteurId" TEXT NOT NULL,
    "auteurNom" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "minutes" INTEGER NOT NULL,
    "tache" TEXT NOT NULL,
    "note" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TempsPasse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TempsPasse_cabinetId_date_idx" ON "TempsPasse"("cabinetId", "date");

-- CreateIndex
CREATE INDEX "TempsPasse_dossierId_date_idx" ON "TempsPasse"("dossierId", "date");

-- AddForeignKey
ALTER TABLE "TempsPasse" ADD CONSTRAINT "TempsPasse_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
