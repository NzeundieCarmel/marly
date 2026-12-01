import { Suspense } from "react";
import { listerPiecesATraiter } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { TableauSerie } from "./tableau-serie";

async function ContenuPieces() {
  const pieces = await listerPiecesATraiter();
  const clients = new Set(pieces.map((p) => p.dossier.id)).size;
  return (
    <CadreCabinet actif="valider">
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Pièces à traiter</h1>
        <p className="text-sm text-muted">
          {pieces.length === 0
            ? "Aucune pièce en attente : tout est à jour."
            : `${pieces.length} pièce${pieces.length > 1 ? "s" : ""} reçue${pieces.length > 1 ? "s" : ""} de ${clients} client${clients > 1 ? "s" : ""}, avec l'écriture que Marly propose.`}
        </p>
      </header>
      {pieces.length > 0 && <TableauSerie key={pieces.map((p) => p.id).join(",")} pieces={pieces} />}
    </CadreCabinet>
  );
}

export default function PagePieces() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement des pièces…</p>}>
      <ContenuPieces />
    </Suspense>
  );
}