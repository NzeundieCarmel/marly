import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { lireMonConseil, lireProfil } from "@/lib/api";
import { CadreTelephone } from "@/components/cadre-telephone";
import { IndicateursConseilVue } from "@/components/indicateurs-conseil";
import { IconeRetour } from "@/components/icones";

async function ContenuConseil({ params }: { params: Promise<{ mois: string }> }) {
  const { mois } = await params;
  const [profil, { bilan, historique }] = await Promise.all([lireProfil(), lireMonConseil(mois)]);
  if (!profil.dossier) {
    redirect("/dossiers");
  }
  if (!bilan) {
    redirect("/envoyer");
  }

  return (
    <CadreTelephone nomDossier={profil.dossier.raisonSociale} actif="envoyer">
      <div className="-ml-2 flex items-center gap-1">
        <Link
          href="/envoyer"
          aria-label="Retour à l'accueil"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-survol"
        >
          <IconeRetour width={22} height={22} />
        </Link>
        <h1 className="text-xl font-bold text-heading">Votre bilan de {bilan.libelle}</h1>
      </div>

      {bilan.commentaire && (
        <section aria-labelledby="titre-mot" className="flex flex-col gap-1.5 rounded-2xl bg-info-bg p-4 text-info-ink">
          <h2 id="titre-mot" className="text-sm font-bold">Le mot de votre cabinet</h2>
          <p className="whitespace-pre-line text-[15px] leading-[22px]">{bilan.commentaire}</p>
        </section>
      )}

      <IndicateursConseilVue m={bilan.indicateurs} p={bilan.precedent} />

      {bilan.points.length > 0 && (
        <section aria-labelledby="titre-points" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <h2 id="titre-points" className="text-base font-bold">À retenir</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px] leading-[22px]">
            {bilan.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      )}

      {historique.length > 1 && (
        <section aria-labelledby="titre-historique" className="flex flex-col gap-2">
          <h2 id="titre-historique" className="text-sm font-medium text-muted">Bilans précédents</h2>
          <div className="flex flex-wrap gap-2">
            {historique
              .filter((h) => h.periode !== bilan.mois)
              .map((h) => (
                <Link
                  key={h.periode}
                  href={`/envoyer/conseil/${h.periode}`}
                  className="flex h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm"
                >
                  {h.libelle}
                </Link>
              ))}
          </div>
        </section>
      )}

      <p className="text-[13px] leading-[19px] text-muted">
        Chiffres tirés de votre comptabilité tenue par votre cabinet. Les ventes sont hors taxes.
      </p>
    </CadreTelephone>
  );
}

export default function PageBilanMois({ params }: { params: Promise<{ mois: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuConseil params={params} />
    </Suspense>
  );
}