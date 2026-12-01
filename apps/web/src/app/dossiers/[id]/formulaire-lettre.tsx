"use client";

import { useActionState } from "react";
import type { LettreMission } from "@/lib/api";
import { enregistrerLettre, type EtatLettre } from "./actions-lettre";

const ETAT_INITIAL: EtatLettre = { erreur: null, enregistree: false };
const CHAMP = "h-11 rounded-xl border border-line-strong bg-surface px-3";

export function FormulaireLettre({
  dossierId,
  lettre,
  aujourdhui,
}: {
  dossierId: string;
  lettre: LettreMission | null;
  aujourdhui: string;
}) {
  const [etat, action, enCours] = useActionState(enregistrerLettre.bind(null, dossierId), ETAT_INITIAL);

  return (
    <form action={action} className="flex flex-col gap-3">
      {etat.erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">{etat.erreur}</p>
      )}
      {etat.enregistree && (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success-ink">Lettre de mission enregistrée.</p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          Honoraires HT (FCFA)
          <input
            name="montantHt"
            inputMode="numeric"
            required
            defaultValue={lettre?.montantHt ?? ""}
            className={`${CHAMP} w-40 text-right tabular-nums`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          Facturés
          <select name="periodicite" defaultValue={lettre?.periodicite ?? "MENSUELLE"} className={CHAMP}>
            <option value="MENSUELLE">Chaque mois</option>
            <option value="TRIMESTRIELLE">Chaque trimestre</option>
            <option value="ANNUELLE">Chaque année</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          À partir du
          <input
            name="dateDebut"
            type="date"
            required
            defaultValue={lettre?.dateDebut.slice(0, 10) ?? aujourdhui}
            className={CHAMP}
          />
        </label>
        <label className="flex h-11 items-center gap-2 text-sm">
          <input name="avecTva" type="checkbox" defaultChecked={lettre?.avecTva ?? true} className="h-5 w-5" />
          TVA 19,25 % en plus
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        Missions (facultatif)
        <textarea
          name="missions"
          rows={2}
          maxLength={500}
          defaultValue={lettre?.missions ?? ""}
          placeholder="Ex. : tenue de la comptabilité, déclarations mensuelles, DSF annuelle"
          className="rounded-xl border border-line-strong bg-surface p-3 text-[15px] text-ink"
        />
      </label>
      <button
        type="submit"
        disabled={enCours}
        className="h-11 self-start rounded-xl bg-action px-5 font-bold text-white disabled:opacity-60"
      >
        {enCours ? "Enregistrement…" : lettre?.actif ? "Mettre à jour" : "Enregistrer la lettre de mission"}
      </button>
    </form>
  );
}