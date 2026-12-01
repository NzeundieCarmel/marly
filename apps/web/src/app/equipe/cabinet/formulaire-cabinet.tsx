"use client";

import { useActionState } from "react";
import type { FicheCabinet } from "@/lib/api";
import { enregistrerFicheCabinet, type EtatFicheCabinet } from "./actions";

const ETAT_INITIAL: EtatFicheCabinet = { erreur: null, enregistree: false };
const CHAMP = "h-11 rounded-xl border border-line-strong bg-surface px-3 text-[15px] text-ink disabled:bg-sunken";

const CHAMPS: { nom: keyof FicheCabinet; libelle: string; aide?: string; type?: string; largeur?: string }[] = [
  { nom: "nom", libelle: "Nom du cabinet", largeur: "sm:col-span-2" },
  { nom: "niu", libelle: "NIU", aide: "14 caractères, ex. : M012345678901A" },
  { nom: "rccm", libelle: "RCCM" },
  { nom: "adresse", libelle: "Adresse", largeur: "sm:col-span-2" },
  { nom: "ville", libelle: "Ville" },
  { nom: "telephone", libelle: "Téléphone", type: "tel" },
  { nom: "email", libelle: "E-mail", type: "email", largeur: "sm:col-span-2" },
  { nom: "banque", libelle: "Banque" },
  { nom: "compte", libelle: "Numéro de compte" },
];

export function FormulaireCabinet({ fiche, modifiable }: { fiche: FicheCabinet; modifiable: boolean }) {
  const [etat, action, enCours] = useActionState(enregistrerFicheCabinet, ETAT_INITIAL);

  return (
    <form action={action} className="flex flex-col gap-4">
      {etat.erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">{etat.erreur}</p>
      )}
      {etat.enregistree && (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success-ink">
          Coordonnées enregistrées. Elles figurent sur les factures d&apos;honoraires.
        </p>
      )}
      <fieldset disabled={!modifiable} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {CHAMPS.map((c) => (
          <label key={c.nom} className={`flex flex-col gap-1 text-sm font-medium text-muted ${c.largeur ?? ""}`}>
            {c.libelle}
            <input
              name={c.nom}
              type={c.type ?? "text"}
              required={c.nom === "nom"}
              defaultValue={fiche[c.nom] ?? ""}
              className={`${CHAMP} ${c.nom === "niu" || c.nom === "rccm" ? "uppercase" : ""}`}
            />
            {c.aide && <span className="text-[13px] font-normal">{c.aide}</span>}
          </label>
        ))}
      </fieldset>
      {modifiable ? (
        <button type="submit" disabled={enCours} className="h-11 self-start rounded-xl bg-action px-5 font-bold text-white disabled:opacity-60">
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
      ) : (
        <p className="text-sm text-muted">Seul le responsable du cabinet modifie ces coordonnées.</p>
      )}
    </form>
  );
}