import Link from "next/link";
import { Suspense } from "react";
import { lireDossier, lireRevision, type Controle, type Gravite } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";

const GRAVITES: Record<Gravite, { texte: string; classe: string; ordre: number }> = {
  BLOQUANT: { texte: "Bloquant", classe: "bg-danger-bg text-danger-ink", ordre: 0 },
  A_REGARDER: { texte: "À regarder", classe: "bg-warning-bg text-warning-ink", ordre: 1 },
  CONFORME: { texte: "Conforme", classe: "bg-success-bg text-success-ink", ordre: 2 },
};

function LigneControle({ c }: { c: Controle }) {
  return (
    <li className="flex flex-col gap-2 border-t border-line px-6 py-4 first:border-t-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex flex-col gap-0.5">
          <span className="text-[13px] text-muted">{c.cycle}</span>
          <strong className="text-[15px]">{c.titre}</strong>
          <span className="text-sm text-muted">{c.resultat}</span>
        </span>
        <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-medium ${GRAVITES[c.gravite].classe}`}>
          {GRAVITES[c.gravite].texte}
        </span>
      </div>
      {c.details.length > 0 && (
        <ul className="ml-1 flex list-disc flex-col gap-1 pl-5 text-sm tabular-nums">
          {c.details.map((d, i) => (
            <li key={`${c.code}-${i}`}>{d}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

async function ContenuRevision({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ annee?: string }>;
}) {
  const [{ id }, { annee: brute }] = await Promise.all([params, searchParams]);
  const annee = Number(brute) || undefined;
  const [dossier, revision] = await Promise.all([lireDossier(id), lireRevision(id, annee)]);
  const controles = [...revision.controles].sort((a, b) => GRAVITES[a.gravite].ordre - GRAVITES[b.gravite].ordre);
  const total = revision.controles.length;

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/dossiers" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${dossier.id}`} className="underline">{dossier.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Révision {revision.annee}</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Révision {revision.annee}</h1>
          <p className="text-sm text-muted">
            {dossier.raisonSociale} · {revision.ecritures} écriture{revision.ecritures > 1 ? "s" : ""} dans l&apos;exercice
          </p>
        </div>
        <nav aria-label="Exercice" className="flex gap-2">
          {[revision.annee - 1, revision.annee + 1].map((a) => (
            <Link
              key={a}
              href={`/dossiers/${dossier.id}/revision?annee=${a}`}
              className="inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol"
            >
              {a < revision.annee ? `← ${a}` : `${a} →`}
            </Link>
          ))}
        </nav>
      </header>

      <section
        aria-label="Résumé"
        className={`flex flex-wrap items-center gap-6 rounded-2xl px-6 py-5 ${
          revision.bloquants > 0 ? "bg-danger-bg text-danger-ink" : revision.aRegarder > 0 ? "bg-warning-bg text-warning-ink" : "bg-success-bg text-success-ink"
        }`}
      >
        <strong className="text-[40px] font-bold leading-[44px] tabular-nums">
          {revision.conformes}/{total}
        </strong>
        <span className="text-base">
          <strong>contrôles conformes.</strong>{" "}
          {revision.bloquants > 0
            ? `${revision.bloquants} point${revision.bloquants > 1 ? "s" : ""} bloquant${revision.bloquants > 1 ? "s" : ""} à corriger avant la clôture et la DSF.`
            : revision.aRegarder > 0
              ? `${revision.aRegarder} point${revision.aRegarder > 1 ? "s" : ""} à regarder.`
              : "Rien à signaler."}
        </span>
      </section>

      <section aria-labelledby="titre-controles" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-controles" className="border-b border-line px-6 py-4 text-lg font-bold">
          Contrôles automatiques
        </h2>
        <ul>
          {controles.map((c) => (
            <LigneControle key={c.code} c={c} />
          ))}
        </ul>
      </section>
      <p className="text-[13px] leading-[19px] text-muted">
        Les contrôles relisent toutes les écritures du dossier jusqu&apos;à la fin de l&apos;exercice : pièces validées, caisse, achats, règlements, saisies et reprise de balance.
      </p>
    </CadreCabinet>
  );
}

export default function PageRevision({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ annee?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Révision en cours…</p>}>
      <ContenuRevision params={params} searchParams={searchParams} />
    </Suspense>
  );
}