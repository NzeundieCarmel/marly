-- AlterTable
ALTER TABLE "Dossier" ADD COLUMN     "responsableId" TEXT;

-- AddForeignKey
ALTER TABLE "Dossier" ADD CONSTRAINT "Dossier_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
