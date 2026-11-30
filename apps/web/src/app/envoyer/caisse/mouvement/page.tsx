import { redirect } from "next/navigation";
import { Suspense } from "react";
import { lireProfil, lireSessionCaisse } from "@/lib/api";
import { CadreTelephone } from "@/components/cadre-telephone";
import { EnTeteCompta } from "@/app/envoyer/compta/en-tete";
import { FormulaireMouvementCaisse } from "../formulaires";

async function ContenuMouvement() {
  const profil = await lireProfil();
  if (!profil.dossier) {
    redirect("/dossiers");
  }
  const { session } = await lireSessionCaisse(profil.dossier.id);
  if (!session) {
    redirect("/envoyer/caisse");
  }
  return (
    <CadreTelephone nomDossier={profil.dossier.raisonSociale} actif="caisse">
      <EnTeteCompta titre="Entrée ou sortie d'argent" retour="/envoyer/caisse" />
      <FormulaireMouvementCaisse dossierId={profil.dossier.id} especes={session.especesAttendues} />
    </CadreTelephone>
  );
}

export default function PageMouvementCaisse() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuMouvement />
    </Suspense>
  );
}