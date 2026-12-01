import { connection } from "next/server";
import { lireLettreMission, type Periodicite } from "@/lib/api";
import { arreterLettre } from "./actions-lettre";
import { FormulaireLettre } from "./formulaire-lettre";

const RYTHMES: Record<Periodicite, string> = {
  MENSUELLE: "par mois",
  TRIMESTRIELLE: "par trimestre",
  ANNUELLE: "par an",
};

const nombre = new Intl.NumberFormat("fr-FR");

// Ce que le cabinet facture à ce client : la base des factures d'honoraires
export async function LettreMissionDossier({ dossierId, peutModifier }: { dossierId: string; peutModifier: boolean }) {
  const { lettre } = await lireLettreMission(dossierId);
  await connection();
  const aujourdhui = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Douala" });
  const active = lettre?.actif ? lettre : null;

  return (
    <section aria-labelledby="titre-lettre" className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="titre-lettre" className="text-lg font-bold">Lettre de mission et honoraires</h2>
          <p className="text-sm text-muted">
            {active
              ? `${nombre.format(active.montantHt)} FCFA HT ${RYTHMES[active.periodicite]}${active.avecTva ? " + TVA" : ""}, depuis le ${active.dateDebut.slice(0, 10).split("-").reverse().join("/")}.`
              : "Aucune lettre de mission en cours : ce client ne reçoit pas de facture d'honoraires."}
          </p>
          {active?.missions && <p className="text-sm">{active.missions}</p>}
        </div>
        {peutModifier && active && (
          <form action={arreterLettre}>
            <input type="hidden" name="dossierId" value={dossierId} />
            <button type="submit" className="h-10 rounded-lg px-3 text-sm text-muted underline">
              Arrêter la facturation
            </button>
          </form>
        )}
      </div>

      {peutModifier ? (
        <FormulaireLettre dossierId={dossierId} lettre={active} aujourdhui={aujourdhui} />
      ) : (
        <p className="text-sm text-muted">Seul le responsable du cabinet fixe les honoraires.</p>
      )}
    </section>
  );
}