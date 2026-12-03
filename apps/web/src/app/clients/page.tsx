import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { lireTableauDeBord, type LigneTableau } from "@/lib/api";
import { initiales } from "@/lib/format";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { IconePlus } from "@/components/icones";

export const metadata: Metadata = { title: "Dossiers clients · Marly" };

const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Douala" });

const LIEN_RAPIDE =
  "flex h-9 items-center rounded-lg border border-line-strong px-3 text-[13px] font-medium hover:bg-survol";

type Recherche = Promise<{ q?: string; regime?: string }>;

const REGIMES: { cle: string; libelle: string }[] = [
  { cle: "", libelle: "Tous" },
  { cle: "REEL", libelle: "Régime réel" },
  { cle: "IGS", libelle: "IGS" },
];

function Carte({ d }: { d: LigneTableau }) {
  const aFaire = d.aValider + d.demandees + d.aCompleter;
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold ${
            d.regime === "REEL" ? "bg-info-bg text-info-ink" : "bg-neutral-bg text-neutral-ink"
          }`}
        >
          {initiales(d.raisonSociale)}
        </span>
        <div className="flex min-w-0 flex-col">
          <Link href={`/dossiers/${d.id}`} className="truncate text-[17px] font-bold text-heading hover:underline">
            {d.raisonSociale}
          </Link>
          <span className="text-[13px] text-muted">
            {d.regime === "REEL" ? "Régime réel" : "IGS"} · suivi par {d.responsable?.nom ?? "personne"}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-sunken px-2 py-2">
          <dt className="text-[12px] text-muted">Pièces</dt>
          <dd className="text-lg font-bold tabular-nums">{d.recues}</dd>
        </div>
        <div className="rounded-xl bg-sunken px-2 py-2">
          <dt className="text-[12px] text-muted">À faire</dt>
          <dd className={`text-lg font-bold tabular-nums ${aFaire > 0 ? "text-warning-ink" : ""}`}>{aFaire}</dd>
        </div>
        <div className="rounded-xl bg-sunken px-2 py-2">
          <dt className="text-[12px] text-muted">Dernier envoi</dt>
          <dd className="truncate pt-1 text-[13px] font-medium">{d.derniereLe ? dateCourte(d.derniereLe) : "jamais"}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/dossiers/${d.id}`}
          className="flex h-9 items-center rounded-lg bg-action px-3 text-[13px] font-bold text-white hover:bg-action-hover"
        >
          Ouvrir le dossier
        </Link>
        <Link href={`/dossiers/${d.id}/messages`} className={LIEN_RAPIDE}>
          Messages
        </Link>
        <Link href={`/dossiers/${d.id}/conseil`} className={LIEN_RAPIDE}>
          Bilan du mois
        </Link>
        <Link href={`/dossiers/${d.id}/paie`} className={LIEN_RAPIDE}>
          Paie
        </Link>
      </div>
    </li>
  );
}

async function ContenuClients({ recherche }: { recherche: Recherche }) {
  const [{ q, regime }, tableau] = await Promise.all([recherche, lireTableauDeBord()]);
  const texte = (q ?? "").trim().toLowerCase();
  const regimeChoisi = regime === "REEL" || regime === "IGS" ? regime : "";
  const dossiers = tableau.dossiers
    .filter((d) => (regimeChoisi ? d.regime === regimeChoisi : true))
    .filter((d) => (texte ? d.raisonSociale.toLowerCase().includes(texte) : true))
    .sort((a, b) => a.raisonSociale.localeCompare(b.raisonSociale, "fr"));
  const lien = (r: string) => {
    const p = new URLSearchParams();
    if (texte) p.set("q", q ?? "");
    if (r) p.set("regime", r);
    const s = p.toString();
    return s ? `/clients?${s}` : "/clients";
  };

  return (
    <CadreCabinet actif="dossiers">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Dossiers clients</h1>
          <p className="text-sm text-muted">
            {tableau.dossiers.length} entreprise{tableau.dossiers.length > 1 ? "s" : ""} suivie
            {tableau.dossiers.length > 1 ? "s" : ""} par le cabinet
          </p>
        </div>
        <Link
          href="/dossiers/nouveau"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-action px-[18px] text-[15px] font-bold text-white hover:bg-action-hover"
        >
          <IconePlus width={18} height={18} />
          Nouveau dossier
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <form action="/clients" className="flex min-w-[260px] flex-1 gap-2">
          {regimeChoisi && <input type="hidden" name="regime" value={regimeChoisi} />}
          <label htmlFor="q" className="sr-only">Rechercher un client</label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q ?? ""}
            placeholder="Rechercher un client…"
            className="h-11 flex-1 rounded-xl border border-line-strong bg-surface px-3 text-[15px]"
          />
          <button type="submit" className="h-11 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium hover:bg-survol">
            Rechercher
          </button>
        </form>
        <nav aria-label="Régime" className="flex flex-wrap gap-2">
          {REGIMES.map((r) => (
            <Link
              key={r.cle || "tous"}
              href={lien(r.cle)}
              aria-current={regimeChoisi === r.cle ? "page" : undefined}
              className={`flex h-10 items-center rounded-full border px-4 text-sm ${
                regimeChoisi === r.cle ? "border-action bg-action font-bold text-white" : "border-line-strong hover:bg-survol"
              }`}
            >
              {r.libelle}
            </Link>
          ))}
        </nav>
      </div>

      {dossiers.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface px-6 py-8 text-center text-muted">
          {tableau.dossiers.length === 0
            ? "Aucun dossier pour l'instant. Crée le premier avec « Nouveau dossier »."
            : "Aucun client ne correspond à ta recherche."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dossiers.map((d) => (
            <Carte key={d.id} d={d} />
          ))}
        </ul>
      )}
    </CadreCabinet>
  );
}

export default function PageClients({ searchParams }: { searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement des dossiers…</p>}>
      <ContenuClients recherche={searchParams} />
    </Suspense>
  );
}