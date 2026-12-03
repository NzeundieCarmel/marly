import Link from "next/link";
import { Suspense } from "react";
import { lireRentabilite, type LigneRentabilite } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille } from "@/components/pastille";
import { formatDuree } from "@/lib/duree";
import { changerCoutHoraire } from "./actions";

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";
const CHAMP = "h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink";

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;

// Ce qu'un dossier rapporte par heure, comparé au coût d'une heure du cabinet
function Verdict({ l, coutHoraire }: { l: LigneRentabilite; coutHoraire: number }) {
  if (l.minutes === 0) return <Pastille ton="neutral">Pas de temps noté</Pastille>;
  if (l.honorairesHt === 0) return <Pastille ton="danger">Rien facturé</Pastille>;
  if (l.marge < 0) return <Pastille ton="danger">À perte</Pastille>;
  if (coutHoraire > 0 && (l.tauxHoraire ?? 0) < coutHoraire * 1.5) return <Pastille ton="warning">Marge faible</Pastille>;
  return <Pastille ton="success">Rentable</Pastille>;
}

type Recherche = Promise<{ annee?: string; erreur?: string; ok?: string }>;

async function ContenuRentabilite({ recherche }: { recherche: Recherche }) {
  const { annee, erreur, ok } = await recherche;
  const r = await lireRentabilite(annee);
  // Les dossiers les moins rentables d'abord : ce sont eux qu'il faut regarder
  const lignes = [...r.lignes].sort((a, b) => {
    if ((a.minutes === 0) !== (b.minutes === 0)) return a.minutes === 0 ? 1 : -1;
    return (a.tauxHoraire ?? 0) - (b.tauxHoraire ?? 0);
  });

  return (
    <CadreCabinet actif="honoraires">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/honoraires" className="underline">Honoraires</Link>
        <span aria-hidden="true">›</span>
        <span>Rentabilité par client</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Rentabilité par client en {r.annee}</h1>
          <p className="text-sm text-muted">
            Honoraires facturés hors taxes face au temps noté sur chaque dossier
            {r.annee === r.anneeCourante ? ", depuis le 1er janvier" : ""}.
          </p>
        </div>
        <nav aria-label="Année" className="flex flex-wrap gap-2">
          <Link href={`/honoraires/rentabilite?annee=${r.annee - 1}`} className={BOUTON_SECONDAIRE}>
            ← {r.annee - 1}
          </Link>
          {r.annee < r.anneeCourante && (
            <Link href={`/honoraires/rentabilite?annee=${r.annee + 1}`} className={BOUTON_SECONDAIRE}>
              {r.annee + 1} →
            </Link>
          )}
        </nav>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
      )}
      {ok === "cout" && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">Coût horaire enregistré.</p>
      )}

      <section aria-labelledby="titre-total" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-total" className="text-lg font-bold">Le cabinet</h2>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
          {[
            { t: "Temps noté", v: formatDuree(r.total.minutes) },
            { t: "Honoraires facturés HT", v: fcfa(r.total.honorairesHt) },
            { t: "Encaissés", v: fcfa(r.total.encaisse) },
            { t: "Coût du temps", v: fcfa(r.total.cout) },
            { t: "Rapporte par heure", v: r.total.tauxHoraire === null ? "—" : fcfa(r.total.tauxHoraire) },
          ].map((c) => (
            <div key={c.t} className="flex flex-col gap-0.5">
              <dt className="text-[13px] text-muted">{c.t}</dt>
              <dd className="text-lg font-bold tabular-nums">{c.v}</dd>
            </div>
          ))}
        </dl>
        {r.peutModifierCout ? (
          <form action={changerCoutHoraire} className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
            <input type="hidden" name="annee" value={r.annee} />
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Coût d&apos;une heure de travail du cabinet (FCFA)
              <input
                name="coutHoraire"
                inputMode="numeric"
                defaultValue={r.coutHoraire}
                className={`${CHAMP} w-40 text-right tabular-nums`}
              />
            </label>
            <button type="submit" className={BOUTON_SECONDAIRE}>
              Enregistrer
            </button>
            <span className="basis-full text-[13px] leading-[19px] text-muted">
              Salaires, charges, loyer et logiciels du mois, divisés par les heures travaillées par l&apos;équipe. Par exemple
              1 500 000 FCFA de frais pour 300 heures donnent 5 000 FCFA de l&apos;heure.
            </span>
          </form>
        ) : (
          <p className="border-t border-line pt-3 text-[13px] text-muted">
            Coût d&apos;une heure de travail du cabinet : {fcfa(r.coutHoraire)}, fixé par le responsable.
          </p>
        )}
      </section>

      <section aria-labelledby="titre-clients" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-clients" className="border-b border-line px-6 py-4 text-lg font-bold">
          Client par client
        </h2>
        {lignes.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">
            Rien à comparer pour l&apos;instant : note le temps passé depuis la fiche de chaque dossier (bouton « Temps passé »).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[13px] text-muted">
                <tr>
                  <th className="px-6 py-2 font-medium">Client</th>
                  <th className="px-2 py-2 text-right font-medium">Temps</th>
                  <th className="px-2 py-2 text-right font-medium">Facturé HT</th>
                  <th className="px-2 py-2 text-right font-medium">Coût du temps</th>
                  <th className="px-2 py-2 text-right font-medium">Marge</th>
                  <th className="px-2 py-2 text-right font-medium">Par heure</th>
                  <th className="px-6 py-2 font-medium">
                    <span className="sr-only">Verdict</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.dossierId} className="border-t border-line align-top">
                    <td className="px-6 py-3">
                      <Link href={`/dossiers/${l.dossierId}/temps`} className="font-medium text-link underline underline-offset-[3px]">
                        {l.raisonSociale}
                      </Link>
                      <span className="block text-[13px] text-muted">
                        {l.responsable ?? "Sans responsable"}
                        {l.prevuAnnuelHt !== null ? ` · lettre de mission ${fcfa(l.prevuAnnuelHt)} HT par an` : " · pas de lettre de mission"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">{formatDuree(l.minutes)}</td>
                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">{nombre.format(l.honorairesHt)}</td>
                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">{nombre.format(l.cout)}</td>
                    <td className={`whitespace-nowrap px-2 py-3 text-right font-bold tabular-nums ${l.marge < 0 ? "text-danger-ink" : ""}`}>
                      {nombre.format(l.marge)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                      {l.tauxHoraire === null ? "—" : nombre.format(l.tauxHoraire)}
                    </td>
                    <td className="px-6 py-3">
                      <Verdict l={l} coutHoraire={r.coutHoraire} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {r.collaborateurs.length > 0 && (
        <section aria-labelledby="titre-equipe" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 id="titre-equipe" className="text-lg font-bold">Temps noté par l&apos;équipe</h2>
          <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            {r.collaborateurs.map((c) => (
              <li key={c.nom}>
                {c.nom} : <strong className="tabular-nums">{formatDuree(c.minutes)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-[13px] leading-[19px] text-muted">
        « Par heure » = honoraires facturés hors taxes divisés par le temps noté. « Marge faible » : moins d&apos;une fois et
        demie le coût horaire. Les montants ne valent que si toute l&apos;équipe note son temps : un dossier sans temps noté paraît
        toujours rentable.
      </p>
    </CadreCabinet>
  );
}

export default function PageRentabilite({ searchParams }: { searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuRentabilite recherche={searchParams} />
    </Suspense>
  );
}