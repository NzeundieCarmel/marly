import Link from "next/link";
import { Suspense } from "react";
import { lireMonHonoraire } from "@/lib/api";
import { documentHonoraires } from "@/lib/document-honoraires";
import { BoutonImprimer } from "@/components/boutons-document";
import { DocumentFacture } from "@/components/document-facture";
import { IconeRetour } from "@/components/icones";

const nombre = new Intl.NumberFormat("fr-FR");

async function ContenuHonoraire({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await lireMonHonoraire(id);

  return (
    <div className="min-h-dvh bg-page pb-10 pt-4 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[794px] flex-col gap-3 px-3 print:hidden">
        <div className="-ml-2 flex items-center gap-1">
          <Link
            href="/envoyer/profil"
            aria-label="Retour au profil"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-survol"
          >
            <IconeRetour width={22} height={22} />
          </Link>
          <h1 className="text-xl font-bold text-heading">Facture {f.numero}</h1>
        </div>
        <p className={`rounded-xl p-3 text-sm ${f.reste > 0 ? "bg-info-bg text-info-ink" : "bg-success-bg text-success-ink"}`}>
          {f.reste > 0
            ? `Reste à payer : ${nombre.format(f.reste)} FCFA. Réglez directement votre cabinet ; il enregistrera votre paiement.`
            : "Cette facture est réglée. Merci."}
        </p>
        <BoutonImprimer className="flex h-11 items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-[15px] font-medium text-ink hover:bg-survol" />
      </div>
      <DocumentFacture document={documentHonoraires(f)} />
    </div>
  );
}

export default function PageHonoraireEntreprise({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuHonoraire params={params} />
    </Suspense>
  );
}