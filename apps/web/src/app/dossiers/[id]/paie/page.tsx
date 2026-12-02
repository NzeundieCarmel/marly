import Link from "next/link";
import { Suspense } from "react";
import { lirePaie, type SalariePaie } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille } from "@/components/pastille";
import { ajouterSalarie, changerParametresPaie, etablirBulletin, modifierSalarie } from "./actions";

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";
const BOUTON_PRINCIPAL =
  "inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover";
const CHAMP = "h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink";
const ETIQUETTE = "flex flex-col gap-1 text-[13px] text-muted";

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const virgule = (n: number) => String(n).replace(".", ",");

const MESSAGES: Record<string, string> = {
  salarie: "Salarié ajouté.",
  modifie: "Fiche du salarié enregistrée.",
  bulletin: "Bulletin établi : l'écriture de paie est passée au grand livre.",
  annule: "Bulletin annulé : l'écriture de paie a été contre-passée.",
  parametres: "Taux de cotisation enregistrés.",
};

function decaler(mois: string, n: number): string {
  const a = Number(mois.slice(0, 4));
  const m = Number(mois.slice(5, 7));
  const index = a * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

function ChampsSalarie({ s }: { s?: SalariePaie }) {
  return (
    <>
      <label className={ETIQUETTE}>
        Nom et prénom
        <input name="nom" required minLength={2} maxLength={80} defaultValue={s?.nom} className={`${CHAMP} w-56`} />
      </label>
      <label className={ETIQUETTE}>
        Poste
        <input name="poste" maxLength={80} defaultValue={s?.poste ?? ""} className={`${CHAMP} w-44`} />
      </label>
      <label className={ETIQUETTE}>
        Matricule
        <input name="matricule" maxLength={30} defaultValue={s?.matricule ?? ""} className={`${CHAMP} w-28`} />
      </label>
      <label className={ETIQUETTE}>
        N° CNPS
        <input name="numeroCnps" maxLength={30} defaultValue={s?.numeroCnps ?? ""} className={`${CHAMP} w-36`} />
      </label>
      <label className={ETIQUETTE}>
        Embauché le
        <input
          type="date"
          name="dateEmbauche"
          required
          defaultValue={s ? s.dateEmbauche.slice(0, 10) : ""}
          className={CHAMP}
        />
      </label>
      <label className={ETIQUETTE}>
        Salaire de base (FCFA)
        <input
          name="salaireBase"
          required
          inputMode="numeric"
          defaultValue={s?.salaireBase ?? ""}
          className={`${CHAMP} w-36 text-right tabular-nums`}
        />
      </label>
    </>
  );
}

type Recherche = Promise<{ mois?: string; erreur?: string; ok?: string }>;

async function ContenuPaie({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { mois, erreur, ok }] = await Promise.all([params, recherche]);
  const p = await lirePaie(id, mois);
  const actifs = p.salaries.filter((s) => s.actif);
  const sansBulletin = actifs.filter((s) => !s.bulletin).length;
  const chiffres = [
    { texte: "Salaires bruts", valeur: p.totaux.brut },
    { texte: "Net à verser aux salariés", valeur: p.totaux.net },
    { texte: "CNPS à déclarer (salarié + employeur)", valeur: p.totaux.cnps },
    { texte: "Impôts retenus et taxes sur salaires", valeur: p.totaux.impots },
    { texte: "Coût total pour l'entreprise", valeur: p.totaux.cout },
  ];

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/dossiers" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{p.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Paie</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Paie de {p.libelle}</h1>
          <p className="text-sm text-muted">
            {p.raisonSociale} · {actifs.length} salarié{actifs.length > 1 ? "s" : ""} · {p.totaux.bulletins} bulletin
            {p.totaux.bulletins > 1 ? "s" : ""} établi{p.totaux.bulletins > 1 ? "s" : ""}
            {sansBulletin > 0 ? ` · ${sansBulletin} à faire` : ""}
          </p>
        </div>
        <nav aria-label="Mois" className="flex flex-wrap gap-2">
          <Link href={`/dossiers/${id}/paie?mois=${decaler(p.mois, -1)}`} className={BOUTON_SECONDAIRE}>
            ← Mois précédent
          </Link>
          <Link href={`/dossiers/${id}/paie?mois=${decaler(p.mois, 1)}`} className={BOUTON_SECONDAIRE}>
            Mois suivant →
          </Link>
        </nav>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
      )}
      {ok && MESSAGES[ok] && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">{MESSAGES[ok]}</p>
      )}

      <section aria-labelledby="titre-totaux" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-totaux" className="text-lg font-bold">Totaux du mois</h2>
          <Link href={`/fiscal?mois=${decaler(p.mois, 1)}`} className="text-sm font-bold text-link underline underline-offset-[3px]">
            Voir l&apos;échéance dans le calendrier fiscal
          </Link>
        </div>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {chiffres.map((c) => (
            <div key={c.texte} className="flex justify-between gap-4 border-b border-line py-1.5">
              <dt>{c.texte}</dt>
              <dd className="tabular-nums">{fcfa(c.valeur)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[13px] text-muted">
          CNPS et impôts sur salaires se déclarent et se paient avant le 15 du mois suivant.
        </p>
      </section>

      <section aria-labelledby="titre-salaries" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-salaries" className="border-b border-line px-6 py-4 text-lg font-bold">Salariés</h2>
        {p.salaries.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">Aucun salarié pour l&apos;instant. Ajoute le premier ci-dessous.</p>
        ) : (
          <ul className="flex flex-col">
            {p.salaries.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 border-t border-line px-6 py-4 first:border-t-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {s.nom} {!s.actif && <Pastille ton="neutral">Sorti</Pastille>}
                    </span>
                    <span className="text-[13px] text-muted">
                      {s.poste ?? "Poste non précisé"} · base {fcfa(s.salaireBase)}
                    </span>
                  </div>
                  {s.bulletin ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <Pastille ton="success">Bulletin établi</Pastille>
                      <span className="text-sm tabular-nums">net {fcfa(s.bulletin.netAPayer)}</span>
                      <Link
                        href={`/dossiers/${id}/paie/${s.bulletin.id}`}
                        className="text-sm font-bold text-link underline underline-offset-[3px]"
                      >
                        Voir le bulletin
                      </Link>
                    </div>
                  ) : (
                    s.actif && (
                      <form action={etablirBulletin} className="flex flex-wrap items-end gap-3">
                        <input type="hidden" name="dossierId" value={id} />
                        <input type="hidden" name="mois" value={p.mois} />
                        <input type="hidden" name="salarieId" value={s.id} />
                        <label className={ETIQUETTE}>
                          Primes et heures sup.
                          <input name="primes" inputMode="numeric" defaultValue="0" className={`${CHAMP} w-32 text-right tabular-nums`} />
                        </label>
                        <label className={ETIQUETTE}>
                          Indemnités non imposables
                          <input name="indemnites" inputMode="numeric" defaultValue="0" className={`${CHAMP} w-32 text-right tabular-nums`} />
                        </label>
                        <button type="submit" className={BOUTON_PRINCIPAL}>
                          Établir le bulletin
                        </button>
                      </form>
                    )
                  )}
                </div>
                <details>
                  <summary className="cursor-pointer text-[13px] text-link underline underline-offset-[3px]">Modifier la fiche</summary>
                  <form action={modifierSalarie} className="mt-3 flex flex-wrap items-end gap-3">
                    <input type="hidden" name="dossierId" value={id} />
                    <input type="hidden" name="mois" value={p.mois} />
                    <input type="hidden" name="salarieId" value={s.id} />
                    <ChampsSalarie s={s} />
                    <label className={ETIQUETTE}>
                      Situation
                      <select name="actif" defaultValue={s.actif ? "oui" : "non"} className={CHAMP}>
                        <option value="oui">Dans l&apos;effectif</option>
                        <option value="non">Sorti de l&apos;entreprise</option>
                      </select>
                    </label>
                    <button type="submit" className={BOUTON_SECONDAIRE}>
                      Enregistrer
                    </button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-ajout" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-ajout" className="text-lg font-bold">Ajouter un salarié</h2>
        <form action={ajouterSalarie} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="dossierId" value={id} />
          <input type="hidden" name="mois" value={p.mois} />
          <ChampsSalarie />
          <button type="submit" className={BOUTON_PRINCIPAL}>
            Ajouter
          </button>
        </form>
      </section>

      <section aria-labelledby="titre-taux" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="titre-taux" className="text-lg font-bold">Taux propres à ce client</h2>
        <form action={changerParametresPaie} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="dossierId" value={id} />
          <input type="hidden" name="mois" value={p.mois} />
          <label className={ETIQUETTE}>
            Prestations familiales (%)
            <input
              name="tauxPrestationsFamiliales"
              inputMode="decimal"
              defaultValue={virgule(p.parametres.tauxPrestationsFamiliales)}
              className={`${CHAMP} w-24 text-right tabular-nums`}
            />
          </label>
          <label className={ETIQUETTE}>
            Accidents du travail (%)
            <input
              name="tauxAccidentsTravail"
              inputMode="decimal"
              defaultValue={virgule(p.parametres.tauxAccidentsTravail)}
              className={`${CHAMP} w-24 text-right tabular-nums`}
            />
          </label>
          <button type="submit" className={BOUTON_SECONDAIRE}>
            Enregistrer
          </button>
          <span className="basis-full text-[13px] leading-[19px] text-muted">
            Prestations familiales : 7 % au régime général, 5,65 % en agricole, 3,7 % dans l&apos;enseignement privé.
            Accidents du travail : 1,75 %, 2,5 % ou 5 % selon le risque fixé par la CNPS. Les nouveaux taux valent pour les
            prochains bulletins.
          </span>
        </form>
      </section>

      <p className="text-[13px] leading-[19px] text-muted">
        Calcul selon les règles 2026 : CNPS pension 4,2 % salarié et 4,2 % employeur (plafond 750 000 FCFA par mois), IRPP au
        barème après 30 % de frais professionnels et 500 000 FCFA d&apos;abattement annuel, CAC 10 %, CFC 1 % et 1,5 %, FNE 1 %,
        redevance audiovisuelle et taxe de développement local selon leurs grilles. Chaque bulletin passe une écriture au journal
        OD (661, 664, 641 contre 431, 447 et 422). Le versement du net se comptabilise avec le relevé de banque ou de caisse.
      </p>
    </CadreCabinet>
  );
}

export default function PagePaie({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement de la paie…</p>}>
      <ContenuPaie params={params} recherche={searchParams} />
    </Suspense>
  );
}