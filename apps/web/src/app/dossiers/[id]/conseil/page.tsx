import Link from "next/link";
import { Suspense } from "react";
import { lireConseil } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { IndicateursConseilVue } from "@/components/indicateurs-conseil";
import { enregistrerConseil } from "../actions-conseil";

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";

function decaler(mois: string, n: number): string {
  const a = Number(mois.slice(0, 4));
  const m = Number(mois.slice(5, 7));
  const index = a * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

type Recherche = Promise<{ mois?: string; erreur?: string; enregistre?: string }>;

async function ContenuConseil({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { mois, erreur, enregistre }] = await Promise.all([params, recherche]);
  const c = await lireConseil(id, mois);
  const publiee = Boolean(c.note?.publieeLe);
  const titre = c.libelle.charAt(0).toUpperCase() + c.libelle.slice(1);

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/dossiers" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{c.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Bilan du mois</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Bilan de {c.libelle}</h1>
          <p className="text-sm text-muted">
            {c.raisonSociale} · {c.indicateurs.ecritures} écriture{c.indicateurs.ecritures > 1 ? "s" : ""} dans le mois ·{" "}
            {publiee ? `publié pour le client le ${dateFr(c.note?.publieeLe ?? "")}` : "pas encore publié"}
          </p>
        </div>
        <nav aria-label="Mois" className="flex flex-wrap gap-2">
          <Link href={`/dossiers/${id}/conseil?mois=${decaler(c.mois, -1)}`} className={BOUTON_SECONDAIRE}>
            ← Mois précédent
          </Link>
          <Link href={`/dossiers/${id}/conseil?mois=${decaler(c.mois, 1)}`} className={BOUTON_SECONDAIRE}>
            Mois suivant →
          </Link>
        </nav>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
      )}
      {enregistre && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">
          {publiee ? "Bilan publié : le client le voit sur son écran d'accueil." : "Bilan enregistré, non publié."}
        </p>
      )}

      <IndicateursConseilVue m={c.indicateurs} p={c.precedent} />

      <section aria-labelledby="titre-points" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-points" className="text-lg font-bold">Ce que Marly remarque</h2>
        {c.points.length === 0 ? (
          <p className="text-sm text-muted">Rien de particulier ce mois-ci.</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">
            {c.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <p className="text-[13px] text-muted">Le client voit aussi ces remarques quand le bilan est publié.</p>
      </section>

      <section aria-labelledby="titre-commentaire" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-commentaire" className="text-lg font-bold">{titre} : ton commentaire au client</h2>
        <form action={enregistrerConseil} className="flex flex-col gap-3">
          <input type="hidden" name="dossierId" value={id} />
          <input type="hidden" name="mois" value={c.mois} />
          <textarea
            name="commentaire"
            rows={5}
            maxLength={2000}
            defaultValue={c.note?.commentaire ?? ""}
            placeholder="Ex. : Bon mois malgré la hausse du transport. Pensez à relancer vos deux clients qui doivent plus de 60 jours."
            className="rounded-xl border border-line-strong bg-surface p-3 text-[15px] text-ink"
          />
          <p className="text-[13px] text-muted">
            Écris en vouvoyant le client : il lira ce texte tel quel dans son application.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              name="publiee"
              value="oui"
              className="h-11 rounded-xl bg-action px-5 font-bold text-white hover:bg-action-hover"
            >
              {publiee ? "Mettre à jour le bilan publié" : "Publier pour le client"}
            </button>
            <button type="submit" name="publiee" value="non" className={BOUTON_SECONDAIRE}>
              {publiee ? "Retirer la publication" : "Enregistrer sans publier"}
            </button>
          </div>
        </form>
      </section>

      {c.publications.length > 0 && (
        <section aria-labelledby="titre-publies" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
          <h2 id="titre-publies" className="text-lg font-bold">Bilans déjà publiés</h2>
          <ul className="flex flex-wrap gap-2">
            {c.publications.map((p) => (
              <li key={p.periode}>
                <Link href={`/dossiers/${id}/conseil?mois=${p.periode}`} className={BOUTON_SECONDAIRE}>
                  {p.periode.slice(5, 7)}/{p.periode.slice(0, 4)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </CadreCabinet>
  );
}

export default function PageConseil({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Préparation du bilan…</p>}>
      <ContenuConseil params={params} recherche={searchParams} />
    </Suspense>
  );
}