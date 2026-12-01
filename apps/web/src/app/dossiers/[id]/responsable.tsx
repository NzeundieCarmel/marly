"use client";

import { useActionState } from "react";
import { changerResponsable, type EtatResponsable } from "../actions";

const INITIAL: EtatResponsable = { erreur: null, ok: false };

export function ResponsableDossier({
  dossierId,
  responsableId,
  membres,
}: {
  dossierId: string;
  responsableId: string | null;
  membres: { id: string; nom: string }[];
}) {
  const [etat, action, enCours] = useActionState(changerResponsable.bind(null, dossierId), INITIAL);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[13px] font-medium text-muted">
        Suivi par
        <select
          name="responsableId"
          defaultValue={responsableId ?? ""}
          className="h-11 min-w-[200px] rounded-xl border border-line-strong bg-surface px-3 text-[15px] text-ink"
        >
          <option value="">Personne</option>
          {membres.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={enCours}
        className="h-11 rounded-xl border border-line-strong bg-surface px-4 text-[15px] font-medium text-ink hover:bg-survol disabled:opacity-60"
      >
        {enCours ? "…" : "Enregistrer"}
      </button>
      {etat.ok && (
        <span role="status" className="pb-3 text-sm text-success-ink">
          Enregistré.
        </span>
      )}
      {etat.erreur && (
        <span role="alert" className="pb-3 text-sm text-danger-ink">
          {etat.erreur}
        </span>
      )}
    </form>
  );
}