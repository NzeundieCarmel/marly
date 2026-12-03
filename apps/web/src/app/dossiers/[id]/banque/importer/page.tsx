import Link from "next/link";
import { Suspense } from "react";
import { lireDossier } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { ImportReleve } from "./import-releve";

async function ContenuImport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dossier = await lireDossier(id);
  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/clients" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${dossier.id}`} className="underline">{dossier.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${dossier.id}/banque`} className="underline">Banque</Link>
        <span aria-hidden="true">›</span>
        <span>Importer un relevé</span>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Importer un relevé</h1>
        <p className="text-sm text-muted">
          Relevé de banque ou de mobile money de {dossier.raisonSociale}, au format CSV ou copié depuis Excel.
        </p>
      </header>
      <ImportReleve dossierId={dossier.id} />
    </CadreCabinet>
  );
}

export default function PageImportReleve({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuImport params={params} />
    </Suspense>
  );
}