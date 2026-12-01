import Link from "next/link";
import { Suspense } from "react";
import { lireDossier } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { ImportBalance } from "./import-balance";

async function ContenuReprise({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dossier = await lireDossier(id);
  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/dossiers" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${dossier.id}`} className="underline">{dossier.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Reprise de la balance</span>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Reprendre la balance</h1>
        <p className="text-sm text-muted">
          Pour démarrer {dossier.raisonSociale} dans Marly en cours d&apos;année, sans ressaisir l&apos;historique.
        </p>
      </header>
      <ImportBalance dossierId={dossier.id} nomDossier={dossier.raisonSociale} />
    </CadreCabinet>
  );
}

export default function PageReprise({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuReprise params={params} />
    </Suspense>
  );
}