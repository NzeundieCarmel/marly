/*
  Warnings:

  - A unique constraint covering the columns `[attendueId,periode]` on the table `DemandePiece` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "DemandePiece" ADD COLUMN     "attendueId" TEXT,
ADD COLUMN     "periode" TEXT,
ADD COLUMN     "relanceLe" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PieceAttendue" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PieceAttendue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PieceAttendue_dossierId_actif_idx" ON "PieceAttendue"("dossierId", "actif");

-- CreateIndex
CREATE UNIQUE INDEX "DemandePiece_attendueId_periode_key" ON "DemandePiece"("attendueId", "periode");

-- AddForeignKey
ALTER TABLE "DemandePiece" ADD CONSTRAINT "DemandePiece_attendueId_fkey" FOREIGN KEY ("attendueId") REFERENCES "PieceAttendue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PieceAttendue" ADD CONSTRAINT "PieceAttendue_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
