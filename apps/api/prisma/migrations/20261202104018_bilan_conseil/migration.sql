-- CreateTable
CREATE TABLE "NoteConseil" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "commentaire" TEXT,
    "publieeLe" TIMESTAMP(3),
    "publieeParId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoteConseil_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NoteConseil_dossierId_periode_key" ON "NoteConseil"("dossierId", "periode");

-- AddForeignKey
ALTER TABLE "NoteConseil" ADD CONSTRAINT "NoteConseil_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
