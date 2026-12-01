import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import {
  lireDossier,
  lireEtatsFinanciers,
  type Coherence,
  type Gravite,
  type LigneActif,
  type LigneEtat,
} from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";

const GRAVITES: Record<Gravite, { texte: string; classe: string }> = {
  BLOQUANT: { texte: "Bloquant", classe: "bg-danger-bg text-danger-ink" },
  A_REGARDER: { texte: "À regarder", classe: "bg-warning-bg text-warning-ink" },
  CONFORME: { texte: "Conforme", classe: "bg-success-bg text-success-ink" },
};

const nombre = new Intl.NumberFormat("fr-FR");
const chiffre = (n: number) => (n === 0 ? "–" : nombre.format(n));

const CELLULE = "px-3 py-2 text-right tabular-nums whitespace-nowrap";
const ENTETE = "px-3 py-2 text-right text-[13px] font-medium text-muted whitespace-nowrap";

function classeLigne(total: boolean, vide: boolean) {
  if (total) return "border-t border-line bg-page font-bold";
  return `border-t border-line ${vide ? "text-muted" : ""}`;
}

function Libelle({ code, libelle }: { code: string; libelle: string }) {
  return (
    <>
      <td className="px-3 py-2 text-[13px] text-muted">{code}</td>
      <td className="min-w-[220px] px-3 py-2">{libelle}</td>
    </>
  );
}

function TableauActif({ lignes, annee, avecN1 }: { lignes: LigneActif[]; annee: number; avecN1: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="px-3 py-2 text-left text-[13px] font-medium text-muted">Réf.</th>
            <th className="px-3 py-2 text-left text-[13px] font-medium text-muted">Actif</th>
            <th className={ENTETE}>Brut</th>
            <th className={ENTETE}>Amort. et dépréc.</th>
            <th className={ENTETE}>Net {annee}</th>
            {avecN1 && <th className={ENTETE}>Net {annee - 1}</th>}
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.ref} className={classeLigne(l.total, l.brut === 0 && l.amort === 0 && l.netN1 === 0)}>
              <Libelle code={l.ref} libelle={l.libelle} />
              <td className={CELLULE}>{chiffre(l.brut)}</td>
              <td className={CELLULE}>{chiffre(l.amort)}</td>
              <td className={CELLULE}>{chiffre(l.net)}</td>
              {avecN1 && <td className={CELLULE}>{chiffre(l.netN1)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableauEtat({
  lignes,
  titre,
  annee,
  avecN1,
}: {
  lignes: LigneEtat[];
  titre: string;
  annee: number;
  avecN1: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="px-3 py-2 text-left text-[13px] font-medium text-muted">Réf.</th>
            <th className="px-3 py-2 text-left text-[13px] font-medium text-muted">{titre}</th>
            <th className={ENTETE}>{annee}</th>
            {avecN1 && <th className={ENTETE}>{annee - 1}</th>}
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.ref} className={classeLigne(l.total, l.montant === 0 && l.montantN1 === 0)}>
              <Libelle code={l.ref} libelle={l.libelle} />
              <td className={CELLULE}>{chiffre(l.montant)}</td>
              {avecN1 && <td className={CELLULE}>{chiffre(l.montantN1)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LigneCoherence({ c }: { c: Coherence }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 border-t border-line px-6 py-4 first:border-t-0">
      <span className="flex flex-col gap-0.5">
        <strong className="text-[15px]">{c.titre}</strong>
        <span className="text-sm text-muted">{c.resultat}</span>
      </span>
      <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-medium ${GRAVITES[c.gravite].classe}`}>
        {GRAVITES[c.gravite].texte}
      </span>
    </li>
  );
}

function Section({ id, titre, children }: { id: string; titre: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <h2 id={id} className="border-b border-line px-6 py-4 text-lg font-bold">
        {titre}
      </h2>
      {children}
    </section>
  );
}

async function ContenuEtats({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ annee?: string; erreur?: string }>;
}) {
  const [{ id }, { annee: brute, erreur }] = await Promise.all([params, searchParams]);
  const annee = Number(brute) || undefined;
  const [dossier, etats] = await Promise.all([lireDossier(id), lireEtatsFinanciers(id, annee)]);
  const bloquants = etats.coherences.filter((c) => c.gravite === "BLOQUANT").length;
  const aRegarder = etats.coherences.filter((c) => c.gravite === "A_REGARDER").length;
  const resultatNet = etats.resultat.find((l) => l.ref === "XI")?.montant ?? 0;
  const totalBilan = etats.actif.find((l) => l.ref === "BZ")?.net ?? 0;

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/dossiers" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${dossier.id}`} className="underline">{dossier.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>États financiers {etats.annee}</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">États financiers {etats.annee}</h1>
          <p className="text-sm text-muted">
            {dossier.raisonSociale} · SYSCOHADA révisé, système normal · {etats.ecritures} écriture
            {etats.ecritures > 1 ? "s" : ""} dans l&apos;exercice · montants en FCFA
          </p>
        </div>
        <nav aria-label="Exercice" className="flex flex-wrap gap-2">
          {bloquants === 0 && (
            <a
              href={`/api/dossiers/${dossier.id}/dsf?annee=${etats.annee}`}
              className="inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover"
            >
              Télécharger la DSF (Excel DGI)
            </a>
          )}
          <Link
            href={`/dossiers/${dossier.id}/revision?annee=${etats.annee}`}
            className="inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol"
          >
            Révision {etats.annee}
          </Link>
          {[etats.annee - 1, etats.annee + 1].map((a) => (
            <Link
              key={a}
              href={`/dossiers/${dossier.id}/etats?annee=${a}`}
              className="inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol"
            >
              {a < etats.annee ? `← ${a}` : `${a} →`}
            </Link>
          ))}
        </nav>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">
          {erreur}
        </p>
      )}

      <section
        aria-label="Résumé"
        className={`flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl px-6 py-5 ${
          bloquants > 0 ? "bg-danger-bg text-danger-ink" : aRegarder > 0 ? "bg-warning-bg text-warning-ink" : "bg-success-bg text-success-ink"
        }`}
      >
        <span className="flex flex-col">
          <span className="text-sm">{resultatNet >= 0 ? "Bénéfice" : "Perte"}</span>
          <strong className="text-[28px] font-bold leading-[34px] tabular-nums">{nombre.format(Math.abs(resultatNet))}</strong>
        </span>
        <span className="flex flex-col">
          <span className="text-sm">Total du bilan</span>
          <strong className="text-[28px] font-bold leading-[34px] tabular-nums">{nombre.format(totalBilan)}</strong>
        </span>
        <span className="text-base">
          {bloquants > 0
            ? `${bloquants} incohérence${bloquants > 1 ? "s" : ""} à corriger avant de télécharger la DSF.`
            : aRegarder > 0
              ? `États cohérents, ${aRegarder} point${aRegarder > 1 ? "s" : ""} à regarder.`
              : "États cohérents."}
        </span>
      </section>

      <Section id="titre-coherences" titre="Contrôles de cohérence">
        <ul>
          {etats.coherences.map((c) => (
            <LigneCoherence key={c.code} c={c} />
          ))}
        </ul>
      </Section>

      <Section id="titre-actif" titre={`Bilan au 31/12/${etats.annee} : actif`}>
        <TableauActif lignes={etats.actif} annee={etats.annee} avecN1={etats.avecN1} />
      </Section>

      <Section id="titre-passif" titre={`Bilan au 31/12/${etats.annee} : passif`}>
        <TableauEtat lignes={etats.passif} titre="Passif" annee={etats.annee} avecN1={etats.avecN1} />
      </Section>

      <Section id="titre-resultat" titre={`Compte de résultat ${etats.annee}`}>
        <TableauEtat lignes={etats.resultat} titre="Produits (+) et charges (−)" annee={etats.annee} avecN1={etats.avecN1} />
      </Section>

      <p className="text-[13px] leading-[19px] text-muted">
        Les états sont calculés à partir de toutes les écritures du dossier : pièces validées, caisse, achats, règlements, saisies et reprise de balance. Les références (AD, BZ, XI…) sont celles de la liasse SYSCOHADA. La DSF téléchargée reprend le modèle Excel de la DGI (système normal) avec l&apos;identification du client, le bilan et le compte de résultat remplis : les notes annexes, le tableau des flux de trésorerie et les fiches R1 à R3 restent à compléter avant le téléversement sur impots.cm.
      </p>
    </CadreCabinet>
  );
}

export default function PageEtatsFinanciers({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ annee?: string; erreur?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Calcul des états financiers…</p>}>
      <ContenuEtats params={params} searchParams={searchParams} />
    </Suspense>
  );
}