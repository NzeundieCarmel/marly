import { redirect } from "next/navigation";
import { Suspense } from "react";
import { lireProfil, listerFactures, listerPaiements } from "@/lib/api";
import { formatMontant } from "@/lib/format";
import { CadreTelephone } from "@/components/cadre-telephone";
import { EnTeteCompta } from "@/app/envoyer/compta/en-tete";
import { EncaisserFacture } from "../formulaires";

async function ContenuFactureCaisse() {
  const [profil, factures, paiements] = await Promise.all([lireProfil(), listerFactures(), listerPaiements()]);
  if (!profil.dossier) {
    redirect("/dossiers");
  }
  const restes = new Map(paiements.filter((p) => p.etat && p.etat !== "PAYEE" && p.reste > 0).map((p) => [p.factureId, p]));
  const aEncaisser = factures.filter((f) => restes.has(f.id));

  return (
    <CadreTelephone nomDossier={profil.dossier.raisonSociale} actif="caisse">
      <EnTeteCompta titre="Encaisser une facture" retour="/envoyer/caisse" />
      <p className="text-sm text-muted">
        Le client vient payer une facture : l&apos;argent entre dans la caisse et la facture passe à « Payée ».
      </p>
      {aEncaisser.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">Aucune facture à encaisser.</p>
      ) : (
        aEncaisser.map((f) => {
          const p = restes.get(f.id);
          if (!p) return null;
          return (
            <section key={f.id} aria-label={`Facture ${f.numero ?? ""}`} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-baseline justify-between gap-3">
                <strong className="text-heading">{f.numero}</strong>
                <span className="truncate text-sm text-muted">{f.client}</span>
              </div>
              <p className="text-sm tabular-nums">
                Reste à payer : <strong>{formatMontant(p.reste)} FCFA</strong>
                {p.etat === "EN_RETARD" && <span className="text-danger-ink"> · en retard</span>}
              </p>
              <EncaisserFacture factureId={f.id} reste={p.reste} />
            </section>
          );
        })
      )}
    </CadreTelephone>
  );
}

export default function PageFactureCaisse() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuFactureCaisse />
    </Suspense>
  );
}