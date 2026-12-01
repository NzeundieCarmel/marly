import { listerPiecesAttendues } from "@/lib/api";
import { retirerPieceAttendue } from "./actions-attendues";
import { FormulaireAttendue } from "./formulaire-attendue";

// Modèles de demandes : chaque début de mois, Marly demande ces pièces pour le mois passé
export async function PiecesAttendues({ dossierId }: { dossierId: string }) {
  const attendues = await listerPiecesAttendues(dossierId);

  return (
    <section aria-labelledby="titre-attendues" className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h2 id="titre-attendues" className="text-lg font-bold">
          Pièces attendues chaque mois ({attendues.length})
        </h2>
        <p className="text-sm text-muted">
          Le 1er de chaque mois, Marly demande ces pièces à l&apos;entreprise pour le mois passé, à fournir avant le 10.
          Un rappel s&apos;affiche dans son application 3 jours avant l&apos;échéance.
        </p>
      </div>

      {attendues.length === 0 ? (
        <p className="text-sm text-muted">Aucune pièce attendue pour l&apos;instant : les demandes restent manuelles.</p>
      ) : (
        <ul className="flex flex-col">
          {attendues.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5 first:border-t-0">
              <span className="font-medium">{a.description}</span>
              <form action={retirerPieceAttendue}>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="dossierId" value={dossierId} />
                <button type="submit" className="h-10 rounded-lg px-3 text-sm text-muted underline">
                  Ne plus demander
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <FormulaireAttendue dossierId={dossierId} />
    </section>
  );
}