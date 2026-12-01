import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  lireFactureHonoraires,
  lireProfil,
  type FactureDocument,
  type FactureHonorairesDetail,
  type ModeReglement,
} from "@/lib/api";
import { BoutonImprimer } from "@/components/boutons-document";
import { DocumentFacture } from "@/components/document-facture";
import { annulerHonoraires, encaisserHonoraires } from "../actions";

const MODES: Record<ModeReglement, string> = {
  VIREMENT: "Virement",
  MTN_MOMO: "MTN Mobile Money",
  ORANGE_MONEY: "Orange Money",
  ESPECES: "Espèces",
  CHEQUE: "Chèque",
  AUTRE: "Autre",
};

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

const BOUTON_SECONDAIRE =
  "inline-flex h-11 items-center rounded-xl border border-line-strong bg-surface px-4 text-[15px] font-medium text-ink hover:bg-survol";
const CHAMP = "h-11 rounded-xl border border-line-strong bg-surface px-3 text-[15px]";

type Recherche = Promise<{ erreur?: string; encaisse?: string; annulee?: string }>;

// Le même gabarit que les factures des entreprises : le cabinet est l'émetteur, le client est le dossier
function versDocument(f: FactureHonorairesDetail): FactureDocument {
  return {
    type: "FACTURE",
    statut: "EMISE",
    numero: f.numero,
    dateEmission: f.dateEmission,
    dateEcheance: f.dateEcheance,
    regime: "REEL",
    tauxTva: f.tauxTva,
    tauxRetenue: 0,
    totalHt: f.montantHt,
    totalTva: f.tva,
    totalTtc: f.totalTtc,
    retenue: 0,
    netAPayer: f.totalTtc,
    client: { nom: f.client, adresse: null, niu: f.clientNiu, telephone: null, email: null },
    emetteur: {
      raisonSociale: f.cabinet.nom,
      niu: f.cabinet.niu,
      rccm: null,
      regime: "REEL",
      formeJuridique: "Cabinet d'expertise comptable",
      adresse: f.cabinet.ville,
      telephone: null,
      email: null,
      centreImpots: null,
      banque: null,
      compte: null,
      conditionsPaiement: `Payable avant le ${dateFr(f.dateEcheance)}.`,
      penalitesRetard: null,
    },
    lignes: [{ designation: f.libelle, detail: "Selon la lettre de mission", quantite: 1, prixUnitaire: f.montantHt, totalHt: f.montantHt }],
    factureOrigine: null,
    avoir: null,
  };
}

async function ContenuFacture({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { erreur, encaisse, annulee }] = await Promise.all([params, recherche]);
  const [profil, f] = await Promise.all([lireProfil(), lireFactureHonoraires(id)]);
  const responsable = profil.role === "RESPONSABLE";
  // La date du jour est lue à chaque visite
  await connection();
  const aujourdhui = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Douala" });

  return (
    <div className="min-h-dvh bg-page pb-10 pt-4 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[794px] flex-col gap-4 px-3 print:hidden">
        <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
          <Link href="/honoraires" className="underline">Honoraires</Link>
          <span aria-hidden="true">›</span>
          <span>{f.numero}</span>
        </nav>

        {erreur && (
          <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
        )}
        {encaisse && (
          <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">Règlement enregistré.</p>
        )}
        {(annulee || f.etat === "ANNULEE") && (
          <p role="status" className="rounded-xl bg-neutral-bg px-4 py-3 text-sm text-neutral-ink">
            Facture annulée : la période peut être facturée à nouveau depuis la page Honoraires.
          </p>
        )}

        <section aria-labelledby="titre-paiement" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 id="titre-paiement" className="text-lg font-bold">
              {f.numero} · {f.client}
            </h1>
            <span className="text-sm text-muted">
              Réglé {fcfa(f.montantRegle)} sur {fcfa(f.totalTtc)}
              {f.reste > 0 ? ` · reste ${fcfa(f.reste)}` : ""}
            </span>
          </div>

          {f.reglements.length > 0 && (
            <ul className="flex flex-col text-sm">
              {f.reglements.map((r) => (
                <li key={r.id} className="flex justify-between gap-3 border-t border-line py-2 first:border-t-0">
                  <span>{dateFr(r.date)} · {MODES[r.mode]}</span>
                  <span className="tabular-nums">{fcfa(r.montant)}</span>
                </li>
              ))}
            </ul>
          )}

          {responsable && f.reste > 0 && f.etat !== "ANNULEE" && (
            <form id="reglement" action={encaisserHonoraires} className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
              <input type="hidden" name="id" value={f.id} />
              <label className="flex flex-col gap-1 text-sm text-muted">
                Montant reçu (FCFA)
                <input name="montant" inputMode="numeric" required defaultValue={f.reste} className={`${CHAMP} w-40 text-right tabular-nums`} />
              </label>
              <label className="flex flex-col gap-1 text-sm text-muted">
                Date
                <input name="date" type="date" required defaultValue={aujourdhui} max={aujourdhui} className={CHAMP} />
              </label>
              <label className="flex flex-col gap-1 text-sm text-muted">
                Mode
                <select name="mode" defaultValue="VIREMENT" className={CHAMP}>
                  {(Object.keys(MODES) as ModeReglement[]).map((m) => (
                    <option key={m} value={m}>{MODES[m]}</option>
                  ))}
                </select>
              </label>
              <button type="submit" className="h-11 rounded-xl bg-action px-5 font-bold text-white hover:bg-action-hover">
                Enregistrer le règlement
              </button>
            </form>
          )}

          <div className="flex flex-wrap gap-3 border-t border-line pt-3">
            <BoutonImprimer className={BOUTON_SECONDAIRE} />
            {responsable && f.etat !== "ANNULEE" && f.montantRegle === 0 && (
              <form action={annulerHonoraires}>
                <input type="hidden" name="id" value={f.id} />
                <button type="submit" className={BOUTON_SECONDAIRE}>Annuler la facture</button>
              </form>
            )}
          </div>
        </section>
      </div>

      <DocumentFacture document={versDocument(f)} />
    </div>
  );
}

export default function PageFactureHonoraires({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement de la facture…</p>}>
      <ContenuFacture params={params} recherche={searchParams} />
    </Suspense>
  );
}