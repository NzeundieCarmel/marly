import { redirect } from "next/navigation";
import { Suspense } from "react";
import { lireProfil } from "@/lib/api";
import { CadreTelephone } from "@/components/cadre-telephone";
import { EnTeteCompta } from "@/app/envoyer/compta/en-tete";
import { ImportArticles } from "./import-articles";

async function ContenuImport() {
  const profil = await lireProfil();
  if (!profil.dossier) {
    redirect("/dossiers");
  }
  return (
    <CadreTelephone nomDossier={profil.dossier.raisonSociale} actif="stock" large>
      <EnTeteCompta titre="Importer des articles" retour="/envoyer/stock" />
      <ImportArticles dossierId={profil.dossier.id} />
    </CadreTelephone>
  );
}

export default function PageImportArticles() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuImport />
    </Suspense>
  );
}