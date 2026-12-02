import Link from "next/link";
import { Suspense } from "react";
import { lireBulletinPaie, type BulletinPaie } from "@/lib/api";
import { BoutonImprimer } from "@/components/boutons-document";
import { annulerBulletin } from "../actions";

const nombre = new Intl.NumberFormat("fr-FR");
const montant = (n: number) => nombre.format(n);
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const taux = (n: number) => `${String(n).replace(".", ",")} %`;

const BOUTON_SECONDAIRE =
  "inline-flex h-11 items-center rounded-xl border border-line-strong bg-surface px-4 text-[15px] font-medium text-ink hover:bg-survol";

type Ligne = { libelle: string; base?: number; taux?: string; salarie?: number; employeur?: number };

function lignes(b: BulletinPaie): Ligne[] {
  const c = b.calcul;
  return [
    { libelle: "Cotisation CNPS · pension vieillesse", base: c.baseCnps, taux: "4,2 %", salarie: c.salarie.cnps, employeur: c.employeur.pension },
    { libelle: "CNPS · prestations familiales", base: c.baseCnps, taux: taux(c.taux.prestationsFamiliales), employeur: c.employeur.prestationsFamiliales },
    { libelle: "CNPS · accidents du travail", base: c.brutTaxable, taux: taux(c.taux.accidentsTravail), employeur: c.employeur.accidentsTravail },
    { libelle: "Impôt sur le revenu (IRPP)", base: c.netImposableAnnuel, taux: "barème annuel", salarie: c.salarie.irpp },
    { libelle: "Centimes additionnels communaux", base: c.salarie.irpp, taux: "10 %", salarie: c.salarie.cac },
    { libelle: "Crédit foncier (CFC)", base: c.brutTaxable, taux: "1 % · 1,5 %", salarie: c.salarie.cfc, employeur: c.employeur.cfc },
    { libelle: "Fonds national de l'emploi (FNE)", base: c.brutTaxable, taux: "1 %", employeur: c.employeur.fne },
    { libelle: "Redevance audiovisuelle (RAV)", base: c.brutTaxable, taux: "grille", salarie: c.salarie.rav },
    { libelle: "Taxe de développement local (TDL)", base: c.salaireBase, taux: "grille", salarie: c.salarie.tdl },
  ];
}

function Document({ b }: { b: BulletinPaie }) {
  const c = b.calcul;
  const cellule = "border-t border-gray-300 px-2 py-1.5";
  return (
    <article className="mx-auto flex max-w-[794px] flex-col gap-5 bg-white px-10 py-10 text-[13px] text-black shadow-sm print:max-w-none print:px-0 print:py-0 print:shadow-none">
      <header className="flex flex-wrap justify-between gap-6">
        <div className="flex flex-col gap-0.5">
          <span className="text-base font-bold">{b.employeur.raisonSociale}</span>
          {b.employeur.niu && <span>NIU : {b.employeur.niu}</span>}
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <h1 className="text-xl font-bold uppercase">Bulletin de paie</h1>
          <span>Période : {b.libelle}</span>
          {b.statut === "ANNULE" && <span className="font-bold">ANNULÉ</span>}
        </div>
      </header>

      <section className="grid grid-cols-2 gap-x-6 gap-y-1 rounded border border-gray-300 p-3">
        <span>Salarié : <strong>{b.salarie.nom}</strong></span>
        <span>Poste : {b.salarie.poste ?? "—"}</span>
        <span>Matricule : {b.salarie.matricule ?? "—"}</span>
        <span>N° CNPS : {b.salarie.numeroCnps ?? "—"}</span>
        <span>Date d&apos;embauche : {dateFr(b.salarie.dateEmbauche)}</span>
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left">
            <th className="px-2 py-1.5">Rémunération</th>
            <th className="px-2 py-1.5 text-right">Montant</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <tr><td className={cellule}>Salaire de base</td><td className={`${cellule} text-right`}>{montant(c.salaireBase)}</td></tr>
          {c.primes > 0 && (
            <tr><td className={cellule}>Primes et heures supplémentaires</td><td className={`${cellule} text-right`}>{montant(c.primes)}</td></tr>
          )}
          <tr className="font-bold"><td className={cellule}>Salaire brut taxable</td><td className={`${cellule} text-right`}>{montant(c.brutTaxable)}</td></tr>
          {c.indemnites > 0 && (
            <tr><td className={cellule}>Indemnités non imposables</td><td className={`${cellule} text-right`}>{montant(c.indemnites)}</td></tr>
          )}
          <tr className="font-bold"><td className={cellule}>Salaire brut total</td><td className={`${cellule} text-right`}>{montant(c.brutTotal)}</td></tr>
        </tbody>
      </table>

      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left">
            <th className="px-2 py-1.5">Cotisations et retenues</th>
            <th className="px-2 py-1.5 text-right">Base</th>
            <th className="px-2 py-1.5 text-right">Taux</th>
            <th className="px-2 py-1.5 text-right">Part salarié</th>
            <th className="px-2 py-1.5 text-right">Part employeur</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {lignes(b).map((l) => (
            <tr key={l.libelle}>
              <td className={cellule}>{l.libelle}</td>
              <td className={`${cellule} text-right`}>{l.base === undefined ? "" : montant(l.base)}</td>
              <td className={`${cellule} text-right`}>{l.taux}</td>
              <td className={`${cellule} text-right`}>{l.salarie === undefined ? "" : montant(l.salarie)}</td>
              <td className={`${cellule} text-right`}>{l.employeur === undefined ? "" : montant(l.employeur)}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td className={cellule} colSpan={3}>Total</td>
            <td className={`${cellule} text-right`}>{montant(c.salarie.total)}</td>
            <td className={`${cellule} text-right`}>{montant(c.employeur.total)}</td>
          </tr>
        </tbody>
      </table>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded border-2 border-black p-3">
        <span className="text-base font-bold">Net à payer</span>
        <span className="text-xl font-bold tabular-nums">{fcfa(c.netAPayer)}</span>
      </section>

      <p className="text-[11px] text-gray-600">
        Coût total employeur : {fcfa(c.coutTotal)}. Revenu net imposable annuel retenu pour l&apos;IRPP : {fcfa(c.netImposableAnnuel)}.
        Bulletin établi le {dateFr(b.creeLe)} avec Marly. À conserver sans limitation de durée.
      </p>
    </article>
  );
}

type Recherche = Promise<{ erreur?: string }>;

async function ContenuBulletin({
  params,
  recherche,
}: {
  params: Promise<{ id: string; bulletinId: string }>;
  recherche: Recherche;
}) {
  const [{ id, bulletinId }, { erreur }] = await Promise.all([params, recherche]);
  const b = await lireBulletinPaie(id, bulletinId);

  return (
    <div className="min-h-dvh bg-page pb-10 pt-4 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[794px] flex-col gap-4 px-3 print:hidden">
        <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
          <Link href={`/dossiers/${id}`} className="underline">{b.employeur.raisonSociale}</Link>
          <span aria-hidden="true">›</span>
          <Link href={`/dossiers/${id}/paie?mois=${b.periode}`} className="underline">Paie de {b.libelle}</Link>
          <span aria-hidden="true">›</span>
          <span>{b.salarie.nom}</span>
        </nav>
        {erreur && (
          <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
        )}
        {b.statut === "ANNULE" && (
          <p role="status" className="rounded-xl bg-neutral-bg px-4 py-3 text-sm text-neutral-ink">
            Bulletin annulé le {b.annuleLe ? dateFr(b.annuleLe) : "—"} : l&apos;écriture de paie a été contre-passée.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <BoutonImprimer className={BOUTON_SECONDAIRE} />
          {b.statut === "VALIDE" && (
            <form action={annulerBulletin}>
              <input type="hidden" name="dossierId" value={id} />
              <input type="hidden" name="mois" value={b.periode} />
              <input type="hidden" name="bulletinId" value={b.id} />
              <button type="submit" className={BOUTON_SECONDAIRE}>
                Annuler ce bulletin
              </button>
            </form>
          )}
        </div>
      </div>

      <Document b={b} />
    </div>
  );
}

export default function PageBulletin({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; bulletinId: string }>;
  searchParams: Recherche;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement du bulletin…</p>}>
      <ContenuBulletin params={params} recherche={searchParams} />
    </Suspense>
  );
}