import Link from "next/link";
import { Suspense } from "react";
import { lireDossier } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { ImportReleve } from "./import-releve";
import { ImportSms } from "./import-sms";

type Recherche = Promise<{ mode?: string }>;

async function ContenuImport({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { mode }] = await Promise.all([params, recherche]);
  const dossier = await lireDossier(id);
  const sms = mode === "sms";
  const onglet = (actif: boolean) =>
    `inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium ${
      actif ? "bg-action font-bold text-white" : "border border-line-strong bg-surface text-ink hover:bg-survol"
    }`;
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
        <p className="text-sm text-muted">Opérations de banque ou de mobile money de {dossier.raisonSociale}.</p>
      </header>
      <nav aria-label="Source" className="flex flex-wrap gap-2">
        <Link href={`/dossiers/${dossier.id}/banque/importer`} aria-current={sms ? undefined : "page"} className={onglet(!sms)}>
          Fichier CSV ou tableau Excel
        </Link>
        <Link
          href={`/dossiers/${dossier.id}/banque/importer?mode=sms`}
          aria-current={sms ? "page" : undefined}
          className={onglet(sms)}
        >
          SMS ou reçus Mobile Money
        </Link>
      </nav>
      {sms ? <ImportSms dossierId={dossier.id} /> : <ImportReleve dossierId={dossier.id} />}
    </CadreCabinet>
  );
}

export default function PageImportReleve({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuImport params={params} recherche={searchParams} />
    </Suspense>
  );
}