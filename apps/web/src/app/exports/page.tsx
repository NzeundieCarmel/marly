import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { lireTableauDeBord } from "@/lib/api";
import { formatMontant, initiales } from "@/lib/format";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { IconeExport } from "@/components/icones";

export const metadata: Metadata = { title: "Exports Sage · Marly" };

const dateLongue = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Douala" });

async function ContenuExports() {
  const tableau = await lireTableauDeBord();
  const prets = tableau.dossiers
    .filter((d) => d.pretesExport > 0)
    .sort((a, b) => b.pretesExport - a.pretesExport);
  const equilibre = tableau.export.debit === tableau.export.credit;

  return (
    <CadreCabinet actif="exports">
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Exports Sage</h1>
        <p className="text-sm text-muted">
          Les pièces validées partent vers Sage en fichier CSV (séparateur « ; »), un lot par dossier.
        </p>
      </header>

      <section aria-label="Résumé" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-5">
          <span className="text-sm text-muted">Prêtes à exporter</span>
          <strong className="text-[28px] tabular-nums">{tableau.export.pieces}</strong>
          <span className="text-[13px] text-muted">
            pièce{tableau.export.pieces > 1 ? "s" : ""} dans {prets.length} dossier{prets.length > 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-5">
          <span className="text-sm text-muted">Contrôle débit / crédit</span>
          <strong className={`text-[20px] tabular-nums ${equilibre ? "text-success-ink" : "text-danger-ink"}`}>
            {formatMontant(tableau.export.debit)} {equilibre ? "=" : "≠"} {formatMontant(tableau.export.credit)}
          </strong>
          <span className="text-[13px] text-muted">FCFA, sur toutes les pièces prêtes</span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-5">
          <span className="text-sm text-muted">Déjà exportées</span>
          <strong className="text-[28px] tabular-nums">{tableau.stats.exportees}</strong>
          <span className="text-[13px] text-muted">
            {tableau.stats.dernierExport ? `dernier export le ${dateLongue(tableau.stats.dernierExport)}` : "aucun export pour l'instant"}
          </span>
        </div>
      </section>

      <section aria-labelledby="titre-prets" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-prets" className="border-b border-line px-6 py-4 text-lg font-bold">
          Dossiers à exporter
        </h2>
        {prets.length === 0 ? (
          <p className="px-6 py-6 text-muted">
            Rien à exporter : valide d&apos;abord des pièces dans{" "}
            <Link href="/pieces" className="font-bold text-link underline">Pièces à traiter</Link>.
          </p>
        ) : (
          <ul className="flex flex-col">
            {prets.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4 first:border-t-0">
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-bg text-sm font-bold text-info-ink">
                    {initiales(d.raisonSociale)}
                  </span>
                  <span className="flex flex-col">
                    <strong>{d.raisonSociale}</strong>
                    <span className="text-[13px] text-muted">
                      {d.pretesExport} pièce{d.pretesExport > 1 ? "s" : ""} validée{d.pretesExport > 1 ? "s" : ""}, pas encore exportée
                      {d.pretesExport > 1 ? "s" : ""}
                    </span>
                  </span>
                </span>
                <Link
                  href={`/dossiers/${d.id}#titre-export`}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover"
                >
                  <IconeExport width={16} height={16} />
                  Exporter
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-[13px] leading-[19px] text-muted">
        Le bouton « Exporter » ouvre la fiche du dossier : le fichier s&apos;y télécharge et l&apos;historique des lots y reste
        disponible. Une pièce exportée n&apos;est plus proposée au lot suivant.
      </p>
    </CadreCabinet>
  );
}

export default function PageExports() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement des exports…</p>}>
      <ContenuExports />
    </Suspense>
  );
}