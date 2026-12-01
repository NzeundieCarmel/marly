import Link from "next/link";
import { Suspense } from "react";
import { lireFicheCabinet, lireProfil } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { FormulaireCabinet } from "./formulaire-cabinet";

async function ContenuCabinet() {
  const [profil, fiche] = await Promise.all([lireProfil(), lireFicheCabinet()]);

  return (
    <CadreCabinet actif="equipe">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/equipe" className="underline">Équipe</Link>
        <span aria-hidden="true">›</span>
        <span>Coordonnées du cabinet</span>
      </nav>
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Coordonnées du cabinet</h1>
        <p className="max-w-2xl text-[15px] text-muted">
          Elles figurent en tête de tes factures d&apos;honoraires. Le NIU est obligatoire sur une facture.
        </p>
      </div>
      <section className="max-w-3xl rounded-2xl border border-line bg-surface p-5">
        <FormulaireCabinet fiche={fiche} modifiable={profil.role === "RESPONSABLE"} />
      </section>
    </CadreCabinet>
  );
}

export default function PageCabinet() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuCabinet />
    </Suspense>
  );
}