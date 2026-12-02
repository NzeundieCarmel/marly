import Link from "next/link";
import { Suspense } from "react";
import {
  lireCalendrierFiscal,
  type CentreImpots,
  type EtatObligation,
  type Obligation,
} from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille, type Ton } from "@/components/pastille";
import { annulerDeclaration, changerParametres, marquerDeclaree } from "./actions";
import { CopierRecap } from "./copier-recap";

const ETATS: Record<EtatObligation, { ton: Ton; texte: string }> = {
  EN_RETARD: { ton: "danger", texte: "En retard" },
  A_COMPLETER: { ton: "warning", texte: "À compléter" },
  PRETE: { ton: "info", texte: "Prête" },
  A_PREPARER: { ton: "neutral", texte: "À préparer" },
  DECLAREE: { ton: "success", texte: "Déclarée" },
};

const CENTRES: Record<CentreImpots, string> = {
  DGE: "DGE (grandes entreprises) · DSF au 15 mars",
  CIME: "CIME ou centre spécialisé · DSF au 15 avril",
  CDI: "Centre divisionnaire (CDI) · DSF au 15 mai",
};

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";
const BOUTON_PRINCIPAL =
  "inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover";
const CHAMP = "h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink";

function decaler(mois: string, n: number): string {
  const a = Number(mois.slice(0, 4));
  const m = Number(mois.slice(5, 7));
  const index = a * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

function recapitulatif(o: Obligation): string {
  const lignes = [`${o.raisonSociale} · ${o.libelle}`, `Échéance : ${dateFr(o.echeance)}`];
  if (o.detail) {
    const d = o.detail;
    lignes.push(
      `TVA facturée sur ventes : ${fcfa(d.tvaCollectee)}`,
      `TVA récupérable sur achats : ${fcfa(d.tvaDeductible)}`,
      d.creditTva > 0 ? `Crédit de TVA à reporter : ${fcfa(d.creditTva)}` : `TVA à reverser : ${fcfa(d.tvaAReverser)}`,
      `Chiffre d'affaires HT : ${fcfa(d.chiffreAffaires)}`,
      `Acompte d'impôt sur le revenu (${String(d.tauxAcompte).replace(".", ",")} %) : ${fcfa(d.acompte)}`,
      `Total à payer : ${fcfa(d.tvaAReverser + d.acompte)}`,
    );
  } else if (o.montant !== null) {
    lignes.push(`Montant : ${fcfa(o.montant)}`);
  }
  return lignes.join("\n");
}

function Tableau({ lignes, mois, voir }: { lignes: Obligation[]; mois: string; voir?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[13px] text-muted">
            <th className="px-4 py-2 font-medium">Date</th>
            <th className="px-4 py-2 font-medium">Client</th>
            <th className="px-4 py-2 font-medium">Obligation</th>
            <th className="px-4 py-2 text-right font-medium">Montant</th>
            <th className="px-4 py-2 font-medium">État</th>
            <th className="px-4 py-2 font-medium">
              <span className="sr-only">Détail</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((o) => (
            <tr key={o.cle} className={`border-t border-line ${voir === o.cle ? "bg-survol" : ""}`}>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">{dateFr(o.echeance).slice(0, 5)}</td>
              <td className="px-4 py-3">
                <Link href={`/dossiers/${o.dossierId}`} className="font-medium underline underline-offset-[3px]">
                  {o.raisonSociale}
                </Link>
              </td>
              <td className="px-4 py-3">{o.libelle}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                {o.montant === null ? "—" : nombre.format(o.montant)}
              </td>
              <td className="px-4 py-3">
                <Pastille ton={ETATS[o.etat].ton}>{ETATS[o.etat].texte}</Pastille>
              </td>
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/fiscal?mois=${mois}&voir=${encodeURIComponent(o.cle)}#detail`}
                  className="whitespace-nowrap font-bold text-link underline underline-offset-[3px]"
                >
                  Ouvrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Detail({ o, retour }: { o: Obligation; retour: string }) {
  const d = o.detail;
  return (
    <section
      id="detail"
      aria-labelledby="titre-detail"
      className="flex flex-col gap-5 rounded-2xl border border-line bg-surface px-6 py-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">{o.raisonSociale}</span>
          <h2 id="titre-detail" className="text-lg font-bold">{o.libelle}</h2>
          <span className="text-sm text-muted">
            Échéance le {dateFr(o.echeance)}
            {o.raison ? ` · ${o.raison}` : ""}
          </span>
        </div>
        <Pastille ton={ETATS[o.etat].ton}>{ETATS[o.etat].texte}</Pastille>
      </header>

      {d && (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-4 border-b border-line py-1.5">
            <dt>TVA facturée sur ventes</dt>
            <dd className="tabular-nums">{fcfa(d.tvaCollectee)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line py-1.5">
            <dt>Chiffre d&apos;affaires HT</dt>
            <dd className="tabular-nums">{fcfa(d.chiffreAffaires)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line py-1.5">
            <dt>TVA récupérable sur achats</dt>
            <dd className="tabular-nums">− {fcfa(d.tvaDeductible)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line py-1.5">
            <dt>Acompte d&apos;impôt ({String(d.tauxAcompte).replace(".", ",")} %)</dt>
            <dd className="tabular-nums">{fcfa(d.acompte)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-1.5 font-bold">
            <dt>{d.creditTva > 0 ? "Crédit de TVA à reporter" : "TVA à reverser"}</dt>
            <dd className="tabular-nums">{fcfa(d.creditTva > 0 ? d.creditTva : d.tvaAReverser)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-1.5 font-bold">
            <dt>Total à payer</dt>
            <dd className="tabular-nums">{fcfa(d.tvaAReverser + d.acompte)}</dd>
          </div>
        </dl>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <CopierRecap texte={recapitulatif(o)} className={BOUTON_SECONDAIRE} />
        {(o.type === "DSF" || o.type === "IGS") && (
          <>
            <Link href={`/dossiers/${o.dossierId}/revision?annee=${o.periode}`} className={BOUTON_SECONDAIRE}>
              Révision {o.periode}
            </Link>
            <Link href={`/dossiers/${o.dossierId}/etats?annee=${o.periode}`} className={BOUTON_SECONDAIRE}>
              États financiers {o.periode}
            </Link>
          </>
        )}
        {o.declarationId ? (
          <form action={annulerDeclaration} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="retour" value={retour} />
            <input type="hidden" name="declarationId" value={o.declarationId} />
            <span className="text-sm text-muted">
              Marquée déclarée le {o.declareeLe ? dateFr(o.declareeLe) : "—"}
            </span>
            <button type="submit" className={BOUTON_SECONDAIRE}>
              Annuler
            </button>
          </form>
        ) : (
          <form action={marquerDeclaree} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="retour" value={retour} />
            <input type="hidden" name="dossierId" value={o.dossierId} />
            <input type="hidden" name="type" value={o.type} />
            <input type="hidden" name="periode" value={o.periode} />
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Montant payé (FCFA)
              <input
                name="montant"
                inputMode="numeric"
                defaultValue={o.montant ?? ""}
                className={`${CHAMP} w-40 text-right tabular-nums`}
              />
            </label>
            <button type="submit" className={BOUTON_PRINCIPAL}>
              Marquer déclarée
            </button>
          </form>
        )}
      </div>

      <form action={changerParametres} className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <input type="hidden" name="retour" value={retour} />
        <input type="hidden" name="dossierId" value={o.dossierId} />
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          Centre des impôts du client
          <select name="centreImpots" defaultValue={o.centreImpots} className={CHAMP}>
            {(Object.keys(CENTRES) as CentreImpots[]).map((c) => (
              <option key={c} value={c}>
                {CENTRES[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          Taux d&apos;acompte (%)
          <input
            name="tauxAcompte"
            inputMode="decimal"
            defaultValue={String(o.tauxAcompte).replace(".", ",")}
            className={`${CHAMP} w-24 text-right tabular-nums`}
          />
        </label>
        <button type="submit" className={BOUTON_SECONDAIRE}>
          Enregistrer
        </button>
        <span className="basis-full text-[13px] leading-[19px] text-muted">
          2,2 % au régime du réel, 5,5 % au régime simplifié (centimes additionnels compris).
        </span>
      </form>
    </section>
  );
}

async function ContenuFiscal({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string; voir?: string; erreur?: string }>;
}) {
  const { mois, voir, erreur } = await searchParams;
  const calendrier = await lireCalendrierFiscal(mois);
  const choisie = [...calendrier.obligations, ...calendrier.enRetard].find((o) => o.cle === voir);
  const retour = `/fiscal?mois=${calendrier.mois}${choisie ? `&voir=${encodeURIComponent(choisie.cle)}` : ""}`;
  const { resume } = calendrier;
  const chiffres: { texte: string; valeur: number; ton: Ton }[] = [
    { texte: "échéances ce mois", valeur: resume.total, ton: "neutral" },
    { texte: "prêtes", valeur: resume.pretes, ton: "info" },
    { texte: "à compléter", valeur: resume.aCompleter, ton: "warning" },
    { texte: "déclarées", valeur: resume.declarees, ton: "success" },
    { texte: "en retard", valeur: resume.enRetard, ton: "danger" },
  ];

  return (
    <CadreCabinet actif="fiscal">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Calendrier fiscal</h1>
          <p className="text-sm text-muted">
            {calendrier.libelleMois.charAt(0).toUpperCase() + calendrier.libelleMois.slice(1)} · tous les clients du cabinet
          </p>
        </div>
        <nav aria-label="Mois" className="flex flex-wrap gap-2">
          <Link href={`/fiscal?mois=${decaler(calendrier.mois, -1)}`} className={BOUTON_SECONDAIRE}>
            ← Mois précédent
          </Link>
          <Link href="/fiscal" className={BOUTON_SECONDAIRE}>
            Ce mois-ci
          </Link>
          <Link href={`/fiscal?mois=${decaler(calendrier.mois, 1)}`} className={BOUTON_SECONDAIRE}>
            Mois suivant →
          </Link>
        </nav>
      </header>

      <ul aria-label="Résumé" className="flex flex-wrap gap-2">
        {chiffres.map((c) => (
          <li key={c.texte}>
            <Pastille ton={c.ton}>
              <strong className="tabular-nums">{c.valeur}</strong> {c.texte}
            </Pastille>
          </li>
        ))}
      </ul>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">
          {erreur}
        </p>
      )}

      {choisie && <Detail key={choisie.cle} o={choisie} retour={retour} />}

      {calendrier.enRetard.length > 0 && (
        <section aria-labelledby="titre-retard" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
          <h2 id="titre-retard" className="border-b border-line px-6 py-4 text-lg font-bold">
            En retard sur les mois précédents
          </h2>
          <Tableau lignes={calendrier.enRetard} mois={calendrier.mois} voir={voir} />
        </section>
      )}

      <section aria-labelledby="titre-mois" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-mois" className="border-b border-line px-6 py-4 text-lg font-bold">
          Échéances de {calendrier.libelleMois}
        </h2>
        {calendrier.obligations.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">Aucune échéance ce mois-ci.</p>
        ) : (
          <Tableau lignes={calendrier.obligations} mois={calendrier.mois} voir={voir} />
        )}
      </section>

      <p className="text-[13px] leading-[19px] text-muted">
        Montants tirés des écritures enregistrées dans Marly pour le mois déclaré : TVA facturée (443), TVA récupérable (445), chiffre d&apos;affaires (70) cotisations CNPS (431) et impôts retenus sur salaires (447), alimentés par les bulletins de paie. Les retenues sur loyers et les précomptes ne sont pas inclus. Les dates sont les échéances légales : vérifiez les reports annoncés par la DGI sur impots.cm.
      </p>
    </CadreCabinet>
  );
}

export default function PageFiscal({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string; voir?: string; erreur?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement du calendrier…</p>}>
      <ContenuFiscal searchParams={searchParams} />
    </Suspense>
  );
}