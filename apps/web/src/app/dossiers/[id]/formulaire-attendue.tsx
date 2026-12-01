"use client";

import { useActionState } from "react";
import { ajouterPieceAttendue, type EtatAttendue } from "./actions-attendues";

const SUGGESTIONS = [
  "Relevé bancaire",
  "Relevé Mobile Money (MTN, Orange)",
  "Factures d'achat",
  "Factures de vente",
  "État de caisse",
  "Bulletins de paie",
  "Quittance de loyer",
];

const ETAT_INITIAL: EtatAttendue = { erreur: null, tour: 0 };

export function FormulaireAttendue({ dossierId }: { dossierId: string }) {
  const [etat, action, enCours] = useActionState(ajouterPieceAttendue.bind(null, dossierId), ETAT_INITIAL);

  return (
    <form key={etat.tour} action={action} className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
      {etat.erreur && (
        <p role="alert" className="basis-full rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
          {etat.erreur}
        </p>
      )}
      <div className="flex min-w-60 flex-1 flex-col gap-1">
        <label htmlFor="description-attendue" className="text-sm font-medium text-muted">
          Ajouter une pièce attendue chaque mois
        </label>
        <input
          id="description-attendue"
          name="description"
          list="suggestions-attendues"
          required
          maxLength={120}
          placeholder="Ex. : Relevé bancaire"
          className="h-11 rounded-xl border border-line-strong px-3"
        />
        <datalist id="suggestions-attendues">
          {SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <button
        type="submit"
        disabled={enCours}
        className="h-11 rounded-xl bg-action px-5 font-bold text-white disabled:opacity-60"
      >
        {enCours ? "Ajout…" : "Ajouter"}
      </button>
    </form>
  );
}