"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Confiance, PieceATraiter } from "@/lib/api";
import { formatMontant } from "@/lib/format";
import { validerSerie, type BilanSerie } from "./serie-actions";

const CONFIANCES: Record<Confiance, { texte: string; classe: string }> = {
  APPRISE: { texte: "Écriture apprise", classe: "bg-success-bg text-success-ink" },
  VENTE: { texte: "Facture Marly", classe: "bg-info-bg text-info-ink" },
  A_VERIFIER: { texte: "À vérifier", classe: "bg-warning-bg text-warning-ink" },
  INCOMPLETE: { texte: "Incomplète", classe: "bg-danger-bg text-danger-ink" },
};

type Vue = "toutes" | "sures" | "verifier";

// « 601 · 4452 / 401 » : comptes débités, puis comptes crédités
function resume(p: PieceATraiter): string {
  const debit = p.lignes.filter((l) => l.debit > 0).map((l) => l.compte);
  const credit = p.lignes.filter((l) => l.credit > 0).map((l) => l.compte);
  return `${debit.join(" · ")} / ${credit.join(" · ")}`;
}

function sure(p: PieceATraiter): boolean {
  return p.confiance === "APPRISE" || p.confiance === "VENTE";
}

export function TableauSerie({ pieces }: { pieces: PieceATraiter[] }) {
  const router = useRouter();
  const [vue, setVue] = useState<Vue>("toutes");
  const [choisies, setChoisies] = useState<Set<string>>(() => new Set(pieces.filter(sure).map((p) => p.id)));
  const [bilan, setBilan] = useState<BilanSerie | null>(null);
  const [enCours, demarrer] = useTransition();

  const visibles = pieces.filter((p) => (vue === "sures" ? sure(p) : vue === "verifier" ? !sure(p) : true));
  const selection = pieces.filter((p) => choisies.has(p.id) && p.confiance !== "INCOMPLETE");
  const total = selection.reduce((s, p) => s + p.montantTtc, 0);
  const toutesVisiblesChoisies = visibles.filter((p) => p.confiance !== "INCOMPLETE").every((p) => choisies.has(p.id));

  function basculer(id: string) {
    setChoisies((actuel) => {
      const suite = new Set(actuel);
      if (suite.has(id)) suite.delete(id);
      else suite.add(id);
      return suite;
    });
  }

  function basculerTout() {
    setChoisies((actuel) => {
      const suite = new Set(actuel);
      for (const p of visibles) {
        if (p.confiance === "INCOMPLETE") continue;
        if (toutesVisiblesChoisies) suite.delete(p.id);
        else suite.add(p.id);
      }
      return suite;
    });
  }

  function valider() {
    const ids = selection.map((p) => p.id);
    demarrer(async () => {
      let validees = 0;
      const refusees: BilanSerie["refusees"] = [];
      for (let i = 0; i < ids.length; i += 100) {
        const r = await validerSerie(ids.slice(i, i + 100));
        validees += r.validees;
        refusees.push(...r.refusees);
        if (r.erreur) {
          setBilan({ validees, refusees, erreur: r.erreur });
          router.refresh();
          return;
        }
      }
      setBilan({ validees, refusees });
      setChoisies(new Set());
      router.refresh();
    });
  }

  const vues: { cle: Vue; libelle: string; nombre: number }[] = [
    { cle: "toutes", libelle: "Toutes", nombre: pieces.length },
    { cle: "sures", libelle: "Écriture sûre", nombre: pieces.filter(sure).length },
    { cle: "verifier", libelle: "À vérifier", nombre: pieces.filter((p) => !sure(p)).length },
  ];

  return (
    <div className="flex flex-col gap-4">
      {bilan && (
        <p role="status" className={`rounded-2xl p-4 text-sm ${bilan.erreur ? "bg-danger-bg text-danger-ink" : "bg-success-bg text-success-ink"}`}>
          <strong>
            {bilan.validees} pièce{bilan.validees > 1 ? "s" : ""} validée{bilan.validees > 1 ? "s" : ""}.
          </strong>
          {bilan.refusees.length > 0 && ` ${bilan.refusees.length} refusée${bilan.refusees.length > 1 ? "s" : ""} : ${bilan.refusees.slice(0, 3).map((r) => r.raison).join(" · ")}.`}
          {bilan.erreur && ` ${bilan.erreur}`}
        </p>
      )}

      <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
          <nav aria-label="Filtrer les pièces" className="flex flex-wrap gap-2">
            {vues.map((v) => (
              <button
                key={v.cle}
                type="button"
                aria-pressed={vue === v.cle}
                onClick={() => setVue(v.cle)}
                className={
                  vue === v.cle
                    ? "inline-flex h-9 items-center rounded-full border border-action bg-action px-3.5 text-sm font-medium text-white"
                    : "inline-flex h-9 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm text-ink hover:bg-survol"
                }
              >
                {v.libelle} · {v.nombre}
              </button>
            ))}
          </nav>
          <button
            type="button"
            disabled={enCours || selection.length === 0}
            onClick={valider}
            className="inline-flex h-11 items-center rounded-xl bg-action px-[18px] text-[15px] font-bold text-white hover:bg-action-hover disabled:opacity-60"
          >
            {enCours
              ? "Validation…"
              : `Valider ${selection.length} pièce${selection.length > 1 ? "s" : ""} · ${formatMontant(total)} FCFA`}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-[15px]">
            <thead>
              <tr className="text-[13px] text-muted">
                <th scope="col" className="w-12 px-6 py-3">
                  <input
                    type="checkbox"
                    aria-label="Tout sélectionner"
                    checked={visibles.length > 0 && toutesVisiblesChoisies}
                    onChange={basculerTout}
                    className="h-5 w-5"
                  />
                </th>
                <th scope="col" className="px-3 py-3 font-medium">Pièce</th>
                <th scope="col" className="px-3 py-3 font-medium">Client</th>
                <th scope="col" className="px-3 py-3 font-medium">Fournisseur</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Montant TTC</th>
                <th scope="col" className="px-3 py-3 font-medium">Écriture proposée</th>
                <th scope="col" className="px-3 py-3 font-medium">Confiance</th>
                <th scope="col" className="px-6 py-3"><span className="sr-only">Ouvrir</span></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id} className="border-t border-line hover:bg-survol">
                  <td className="px-6 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Sélectionner ${p.numero ?? p.fournisseur ?? "la pièce"}`}
                      disabled={p.confiance === "INCOMPLETE"}
                      checked={choisies.has(p.id) && p.confiance !== "INCOMPLETE"}
                      onChange={() => basculer(p.id)}
                      className="h-5 w-5"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <span className="flex flex-col">
                      <span className="font-medium">{p.numero ?? "Sans numéro"}</span>
                      <span className="text-[13px] tabular-nums text-muted">
                        {new Date(p.date).toLocaleDateString("fr-FR", { timeZone: "UTC" })}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-3">{p.dossier.raisonSociale}</td>
                  <td className="px-3 py-3">
                    <span className="flex flex-col">
                      <span>{p.fournisseur ?? "Non précisé"}</span>
                      <span className="text-[13px] text-muted">{p.categorie}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatMontant(p.montantTtc)}</td>
                  <td className="px-3 py-3">
                    <span className="flex flex-col">
                      <span className="tabular-nums">
                        {p.journal} · {resume(p)}
                      </span>
                      {p.souvenir && (
                        <span className="text-[13px] text-muted">
                          Compte {p.souvenir.compte} retenu {p.souvenir.fois} fois
                          {p.souvenir.source === "cabinet" ? " (autre client)" : ""}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-medium ${CONFIANCES[p.confiance].classe}`}>
                      {CONFIANCES[p.confiance].texte}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right">
                    <Link href={`/pieces/${p.id}`} className="font-bold text-link underline underline-offset-[3px]">
                      Ouvrir
                    </Link>
                  </td>
                </tr>
              ))}
              {visibles.length === 0 && (
                <tr className="border-t border-line">
                  <td colSpan={8} className="px-6 py-6 text-muted">
                    Aucune pièce dans cette catégorie.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-[13px] leading-[19px] text-muted">
        Les pièces « Écriture apprise » et « Facture Marly » sont cochées d&apos;office. Les autres s&apos;ouvrent une par une pour vérifier le compte proposé ;
        une pièce incomplète (montant ou compte manquant) ne peut pas être validée en série.
      </p>
    </div>
  );
}