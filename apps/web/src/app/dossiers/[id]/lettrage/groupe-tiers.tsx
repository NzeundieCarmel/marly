"use client";

import { useState } from "react";
import type { MouvementALettrer } from "@/lib/api";
import { lettrerSelection } from "./actions";

const nombre = new Intl.NumberFormat("fr-FR");
const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

// Lignes non lettrées d'un tiers : on coche la facture et son paiement, le total doit tomber à zéro
export function GroupeTiers({
  dossierId,
  compte,
  tiers,
  solde,
  mouvements,
}: {
  dossierId: string;
  compte: string;
  tiers: string | null;
  solde: number;
  mouvements: MouvementALettrer[];
}) {
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const choisis = mouvements.filter((m) => coches.has(m.id));
  const debit = choisis.reduce((s, m) => s + m.debit, 0);
  const credit = choisis.reduce((s, m) => s + m.credit, 0);
  const equilibre = choisis.length >= 2 && debit === credit && debit > 0;

  function basculer(id: string) {
    const suivant = new Set(coches);
    if (suivant.has(id)) suivant.delete(id);
    else suivant.add(id);
    setCoches(suivant);
  }

  return (
    <form action={lettrerSelection} className="flex flex-col border-t border-line first:border-t-0">
      <input type="hidden" name="dossierId" value={dossierId} />
      <input type="hidden" name="compte" value={compte} />
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-2 pt-4">
        <h3 className="font-bold">{tiers ?? "Sans tiers (paiements passés depuis la banque ou la caisse)"}</h3>
        <span className="text-sm tabular-nums text-muted">
          Reste {solde > 0 ? "dû par ce tiers" : solde < 0 ? "dû à ce tiers" : "soldé"} : {nombre.format(Math.abs(solde))} FCFA
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-[13px] text-muted">
            <tr>
              <th className="w-10 px-6 py-1.5 font-medium">
                <span className="sr-only">Choisir</span>
              </th>
              <th className="px-2 py-1.5 font-medium">Date</th>
              <th className="px-2 py-1.5 font-medium">Écriture</th>
              <th className="px-2 py-1.5 font-medium">Libellé</th>
              <th className="px-2 py-1.5 text-right font-medium">Débit</th>
              <th className="px-6 py-1.5 text-right font-medium">Crédit</th>
            </tr>
          </thead>
          <tbody>
            {mouvements.map((m) => (
              <tr key={m.id} className={`border-t border-line ${coches.has(m.id) ? "bg-info-bg" : ""}`}>
                <td className="px-6 py-1.5">
                  <input
                    type="checkbox"
                    name="m"
                    value={m.id}
                    checked={coches.has(m.id)}
                    onChange={() => basculer(m.id)}
                    aria-label={`${m.libelle} du ${date(m.date)}`}
                    className="h-5 w-5"
                  />
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{date(m.date)}</td>
                <td className="whitespace-nowrap px-2 py-1.5">
                  {m.journal} n° {m.numero}
                </td>
                <td className="px-2 py-1.5">{m.libelle}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{m.debit ? nombre.format(m.debit) : ""}</td>
                <td className="px-6 py-1.5 text-right tabular-nums">{m.credit ? nombre.format(m.credit) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 px-6 pb-4 pt-2">
        {choisis.length > 0 && (
          <span className={`text-sm tabular-nums ${equilibre ? "text-success-ink" : "text-muted"}`}>
            Sélection : débit {nombre.format(debit)}, crédit {nombre.format(credit)}
            {equilibre ? " · équilibrée" : ` · écart ${nombre.format(Math.abs(debit - credit))}`}
          </span>
        )}
        <button
          type="submit"
          disabled={!equilibre}
          className="inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover disabled:opacity-50"
        >
          Lettrer la sélection
        </button>
      </div>
    </form>
  );
}