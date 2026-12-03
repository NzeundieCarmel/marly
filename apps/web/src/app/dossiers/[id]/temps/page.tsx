import Link from "next/link";
import { Suspense } from "react";
import { lireTemps } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { TACHES, formatDuree, libelleTache } from "@/lib/duree";
import { ajouterTemps, supprimerTemps } from "./actions";

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";
const BOUTON_PRINCIPAL =
  "inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover";
const CHAMP = "h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink";
const ETIQUETTE = "flex flex-col gap-1 text-[13px] text-muted";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const nomMois = (mois: string) => `${MOIS[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;
const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

function decaler(mois: string, n: number): string {
  const index = Number(mois.slice(0, 4)) * 12 + Number(mois.slice(5, 7)) - 1 + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

const MESSAGES: Record<string, string> = {
  ajoute: "Temps enregistré.",
  retire: "Saisie retirée.",
};

type Recherche = Promise<{ mois?: string; erreur?: string; ok?: string }>;

async function ContenuTemps({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { mois, erreur, ok }] = await Promise.all([params, recherche]);
  const t = await lireTemps(id, mois);
  const moisCourant = t.aujourdhui.slice(0, 7);
  const dateParDefaut = t.mois === moisCourant ? t.aujourdhui : `${t.mois}-01`;

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/clients" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{t.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Temps passé</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Temps passé en {nomMois(t.mois)}</h1>
          <p className="text-sm text-muted">
            {t.raisonSociale} · {formatDuree(t.totalMois)} ce mois-ci · {formatDuree(t.totalAnnee)} depuis le 1er janvier
          </p>
        </div>
        <nav aria-label="Mois" className="flex flex-wrap gap-2">
          <Link href={`/dossiers/${id}/temps?mois=${decaler(t.mois, -1)}`} className={BOUTON_SECONDAIRE}>
            ← Mois précédent
          </Link>
          {t.mois < moisCourant && (
            <Link href={`/dossiers/${id}/temps?mois=${decaler(t.mois, 1)}`} className={BOUTON_SECONDAIRE}>
              Mois suivant →
            </Link>
          )}
        </nav>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
      )}
      {ok && MESSAGES[ok] && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">{MESSAGES[ok]}</p>
      )}

      <section aria-labelledby="titre-saisir" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-saisir" className="text-lg font-bold">Noter du temps</h2>
        <form action={ajouterTemps} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="dossierId" value={id} />
          <input type="hidden" name="mois" value={t.mois} />
          <label className={ETIQUETTE}>
            Date
            <input type="date" name="date" required max={t.aujourdhui} defaultValue={dateParDefaut} className={CHAMP} />
          </label>
          <label className={ETIQUETTE}>
            Durée
            <input name="duree" required placeholder="1h30" className={`${CHAMP} w-28`} />
          </label>
          <label className={ETIQUETTE}>
            Tâche
            <select name="tache" defaultValue="SAISIE" className={CHAMP}>
              {TACHES.map((x) => (
                <option key={x.valeur} value={x.valeur}>
                  {x.libelle}
                </option>
              ))}
            </select>
          </label>
          <label className={ETIQUETTE}>
            Note (facultatif)
            <input name="note" maxLength={200} placeholder="Pièces d'octobre" className={`${CHAMP} w-64`} />
          </label>
          <button type="submit" className={BOUTON_PRINCIPAL}>
            Enregistrer
          </button>
        </form>
        <p className="text-[13px] text-muted">Durée en « 1h30 », « 45 min » ou « 2 » pour deux heures.</p>
      </section>

      <section aria-labelledby="titre-saisies" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-saisies" className="border-b border-line px-6 py-4 text-lg font-bold">
          Saisies de {nomMois(t.mois)}
        </h2>
        {t.saisies.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">Aucun temps noté ce mois-ci.</p>
        ) : (
          <ul className="flex flex-col">
            {t.saisies.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-3 first:border-t-0">
                <span className="flex flex-col">
                  <span className="text-sm font-medium">
                    {libelleTache(s.tache)}
                    {s.note ? ` · ${s.note}` : ""}
                  </span>
                  <span className="text-[13px] text-muted">
                    {date(s.date)} · {s.auteurNom}
                  </span>
                </span>
                <span className="flex items-center gap-4">
                  <span className="font-bold tabular-nums">{formatDuree(s.minutes)}</span>
                  {s.modifiable && (
                    <form action={supprimerTemps}>
                      <input type="hidden" name="dossierId" value={id} />
                      <input type="hidden" name="mois" value={t.mois} />
                      <input type="hidden" name="tempsId" value={s.id} />
                      <button type="submit" className="text-[13px] text-link underline underline-offset-[3px]">
                        Retirer
                      </button>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-[13px] leading-[19px] text-muted">
        Le temps noté ici sert seulement au cabinet : le client ne le voit pas. Il alimente la{" "}
        <Link href="/honoraires/rentabilite" className="text-link underline underline-offset-[3px]">
          rentabilité par client
        </Link>
        .
      </p>
    </CadreCabinet>
  );
}

export default function PageTemps({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuTemps params={params} recherche={searchParams} />
    </Suspense>
  );
}