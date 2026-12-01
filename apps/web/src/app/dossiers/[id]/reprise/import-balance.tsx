"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { formatMontant } from "@/lib/format";
import { reprendreBalance, type ResultatReprise } from "./actions";

type Champ = "compte" | "intitule" | "debit" | "credit";

// Noms de colonnes reconnus : balances Sage, Ciel, Excel ; les soldes passent avant les mouvements
const CHAMPS: { champ: Champ; libelle: string; obligatoire: boolean; mots: string[] }[] = [
  { champ: "compte", libelle: "N° de compte", obligatoire: true, mots: ["cg_num", "n° compte", "numero de compte", "compte", "numero", "cpt", "n°"] },
  { champ: "intitule", libelle: "Intitulé", obligatoire: false, mots: ["cg_intitule", "intitule", "libelle", "designation"] },
  { champ: "debit", libelle: "Solde débiteur", obligatoire: true, mots: ["solde debiteur", "solde debit", "soldes debit", "debiteur", "debit"] },
  { champ: "credit", libelle: "Solde créditeur", obligatoire: true, mots: ["solde crediteur", "solde credit", "soldes credit", "crediteur", "credit"] },
];

const CHAMP_CLASSE = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-[15px] text-ink";
const ETIQUETTE = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

interface Ligne {
  numero: number;
  brut: string;
  compte: string;
  intitule: string;
  debit: number;
  credit: number;
  erreur: string | null;
}

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function decouperLigne(ligne: string, sep: string): string[] {
  const cases: string[] = [];
  let courant = "";
  let guillemets = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (guillemets) {
      if (c === '"') {
        if (ligne[i + 1] === '"') {
          courant += '"';
          i++;
        } else guillemets = false;
      } else courant += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) {
      cases.push(courant);
      courant = "";
    } else courant += c;
  }
  cases.push(courant);
  return cases.map((s) => s.trim());
}

function decouper(texte: string): string[][] {
  const lignes = texte.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim() !== "");
  if (lignes.length === 0) return [];
  const sep = ["\t", ";", ","].map((s) => ({ s, n: lignes[0].split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  return lignes.map((l) => decouperLigne(l, sep));
}

// « 1 250 000 », « 1.250.000,00 », « (15 000) » pour un négatif : nombre, 0 si vide, NaN si illisible
function nombre(texte: string): number {
  let s = texte.replace(/[\s  ]/g, "").replace(/(fcfa|xaf|cfa)$/i, "");
  if (!s || s === "-") return 0;
  let negatif = false;
  if (/^\(.*\)$/.test(s)) {
    negatif = true;
    s = s.slice(1, -1);
  }
  if (s.includes(",") && s.includes(".")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return Number.NaN;
  return negatif ? -n : n;
}

function devinerColonnes(entetes: string[]): Record<Champ, number> {
  const noms = entetes.map(normaliser);
  const pris = new Set<number>();
  const resultat = {} as Record<Champ, number>;
  for (const passe of ["exact", "contient"] as const) {
    for (const c of CHAMPS) {
      if (resultat[c.champ] !== undefined) continue;
      for (const mot of c.mots) {
        const m = normaliser(mot);
        if (passe === "contient" && m.length <= 3) continue;
        const i = noms.findIndex((n, idx) => !pris.has(idx) && (passe === "exact" ? n === m : n.includes(m)));
        if (i >= 0) {
          resultat[c.champ] = i;
          pris.add(i);
          break;
        }
      }
    }
  }
  for (const c of CHAMPS) if (resultat[c.champ] === undefined) resultat[c.champ] = -1;
  return resultat;
}

function finDuMoisPrecedent(): string {
  const d = new Date();
  const fin = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0));
  return fin.toISOString().slice(0, 10);
}

export function ImportBalance({ dossierId, nomDossier }: { dossierId: string; nomDossier: string }) {
  const [texte, setTexte] = useState("");
  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [avecEntetes, setAvecEntetes] = useState(true);
  const [colonnes, setColonnes] = useState<Record<Champ, number> | null>(null);
  const [zeros, setZeros] = useState(true);
  const [date, setDate] = useState(finDuMoisPrecedent);
  const [resultat, setResultat] = useState<ResultatReprise | null>(null);
  const [enCours, demarrer] = useTransition();

  const tableau = decouper(texte);
  const entetes = avecEntetes ? (tableau[0] ?? []) : (tableau[0] ?? []).map((_, i) => `Colonne ${i + 1}`);
  const donnees = avecEntetes ? tableau.slice(1) : tableau;
  const choix = colonnes ?? devinerColonnes(entetes);

  const lignes: Ligne[] = donnees
    .map((cases, i) => {
      const lire = (c: Champ) => (choix[c] >= 0 ? (cases[choix[c]] ?? "") : "");
      const brut = lire("compte");
      let compte = brut.replace(/\D/g, "");
      // Comptes Sage sur 8 chiffres : 40110000 devient 4011
      if (zeros) while (compte.length > 3 && compte.endsWith("0")) compte = compte.slice(0, -1);
      const debit = nombre(lire("debit"));
      const credit = nombre(lire("credit"));
      let erreur: string | null = null;
      if (!/^\d{2,12}$/.test(compte) || !/^[1-9]/.test(compte)) erreur = "numéro de compte illisible";
      else if (Number.isNaN(debit) || Number.isNaN(credit)) erreur = "montant illisible";
      // Un montant négatif change de colonne : -15 000 au débit = 15 000 au crédit
      const net = (Number.isNaN(debit) ? 0 : debit) - (Number.isNaN(credit) ? 0 : credit);
      return {
        numero: i + (avecEntetes ? 2 : 1),
        brut,
        compte,
        intitule: lire("intitule").slice(0, 120),
        debit: net > 0 ? Math.round(net) : 0,
        credit: net < 0 ? Math.round(-net) : 0,
        erreur,
      };
    })
    // Lignes de total ou de titre sans numéro de compte : écartées sans bruit
    .filter((l) => l.brut.trim() !== "" && !/^total/i.test(l.intitule) && !/total/i.test(l.brut));

  const valides = lignes.filter((l) => !l.erreur && (l.debit > 0 || l.credit > 0));
  const erreurs = lignes.filter((l) => l.erreur);
  const totalDebit = valides.reduce((s, l) => s + l.debit, 0);
  const totalCredit = valides.reduce((s, l) => s + l.credit, 0);
  const equilibree = totalDebit === totalCredit && totalDebit > 0;
  const manquants = CHAMPS.filter((c) => c.obligatoire && choix[c.champ] < 0);

  function charger(fichier: File) {
    setNomFichier(fichier.name);
    setColonnes(null);
    setResultat(null);
    fichier.arrayBuffer().then((octets) => {
      let contenu: string;
      try {
        contenu = new TextDecoder("utf-8", { fatal: true }).decode(octets);
      } catch {
        contenu = new TextDecoder("windows-1252").decode(octets);
      }
      setTexte(contenu.replace(/^﻿/, ""));
    });
  }

  function importer() {
    demarrer(async () => {
      const r = await reprendreBalance(
        dossierId,
        date,
        valides.map((l) => ({ compte: l.compte, intitule: l.intitule, debit: l.debit, credit: l.credit })),
      );
      setResultat(r);
    });
  }

  if (resultat && !resultat.erreur) {
    return (
      <section role="status" className="flex flex-col gap-3 rounded-2xl bg-success-bg p-5 text-success-ink">
        <h2 className="text-lg font-bold">Balance reprise pour {nomDossier}.</h2>
        <p className="text-sm">
          Écriture OD n° {resultat.numero} au {date.split("-").reverse().join("/")} : {resultat.comptes} comptes repris
          {resultat.comptesCrees ? `, dont ${resultat.comptesCrees} ajoutés au plan du dossier` : ""}.
        </p>
        <Link
          href={`/dossiers/${dossierId}`}
          className="inline-flex h-11 items-center self-start rounded-xl bg-action px-[18px] text-[15px] font-bold text-white hover:bg-action-hover"
        >
          Retour au dossier
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-bold">1. La balance</h2>
        <p className="text-sm text-muted">
          Exporte la balance générale depuis Sage (ou ton logiciel actuel) en CSV, ou copie ses lignes dans Excel et colle-les ici.
        </p>
        <label className={ETIQUETTE}>
          Fichier CSV ou TXT
          <input
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) charger(f);
            }}
            className="text-[15px] text-ink file:mr-3 file:h-11 file:rounded-xl file:border file:border-line-strong file:bg-surface file:px-4 file:font-bold"
          />
        </label>
        {nomFichier && <p className="text-sm text-muted">Fichier lu : {nomFichier}</p>}
        <label className={ETIQUETTE}>
          Ou colle ici les lignes copiées depuis Excel
          <textarea
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value);
              setColonnes(null);
              setResultat(null);
            }}
            rows={5}
            spellCheck={false}
            placeholder={"Compte\tIntitulé\tSolde débiteur\tSolde créditeur\n57100000\tCaisse\t184200\t\n40110000\tFournisseurs\t\t316400"}
            className="rounded-xl border border-line-strong bg-surface p-3 font-mono text-[13px] text-ink"
          />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
          <input
            type="checkbox"
            checked={avecEntetes}
            onChange={(e) => {
              setAvecEntetes(e.target.checked);
              setColonnes(null);
            }}
            className="h-5 w-5"
          />
          La première ligne contient les titres des colonnes
        </label>
      </section>

      {tableau.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-lg font-bold">2. Les colonnes et la date</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CHAMPS.map((c) => (
              <label key={c.champ} className={ETIQUETTE}>
                {c.libelle}
                <select
                  value={choix[c.champ]}
                  onChange={(e) => setColonnes({ ...choix, [c.champ]: Number(e.target.value) })}
                  className={`${CHAMP_CLASSE} ${c.obligatoire && choix[c.champ] < 0 ? "border-danger-ink" : ""}`}
                >
                  <option value={-1}>Aucune</option>
                  {entetes.map((e, i) => (
                    <option key={`${e}-${i}`} value={i}>
                      {e || `Colonne ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p className="text-[13px] text-muted">
            Si la balance n&apos;a qu&apos;une colonne de solde (positif au débit, négatif au crédit), choisis-la comme « Solde débiteur » et « Aucune » pour le crédit.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={ETIQUETTE}>
              Date des soldes (dernier jour repris)
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={CHAMP_CLASSE} />
            </label>
            <label className="flex min-h-11 items-center gap-3 self-end pb-1 text-[15px] text-ink">
              <input type="checkbox" checked={zeros} onChange={(e) => setZeros(e.target.checked)} className="h-5 w-5" />
              Retirer les zéros de fin (40110000 → 4011)
            </label>
          </div>
        </section>
      )}

      {lignes.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-lg font-bold">3. Vérification</h2>
          <div className={`flex flex-wrap gap-x-6 gap-y-1 rounded-xl p-4 text-sm tabular-nums ${equilibree ? "bg-success-bg text-success-ink" : "bg-danger-bg text-danger-ink"}`}>
            <span>
              <strong>{valides.length}</strong> compte{valides.length > 1 ? "s" : ""}
            </span>
            <span>Débit {formatMontant(totalDebit)}</span>
            <span>Crédit {formatMontant(totalCredit)}</span>
            <strong>{equilibree ? "Balance équilibrée" : `Écart ${formatMontant(Math.abs(totalDebit - totalCredit))} FCFA`}</strong>
          </div>
          {erreurs.length > 0 && (
            <p className="text-sm text-danger-ink">
              {erreurs.length} ligne{erreurs.length > 1 ? "s" : ""} illisible{erreurs.length > 1 ? "s" : ""}, non reprise{erreurs.length > 1 ? "s" : ""} : ligne{erreurs.length > 1 ? "s" : ""}{" "}
              {erreurs.slice(0, 8).map((l) => l.numero).join(", ")}
              {erreurs.length > 8 ? "…" : ""}.
            </p>
          )}
          <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-surface text-left text-muted">
                <tr>
                  <th className="px-2 py-2 font-medium">Ligne</th>
                  <th className="px-2 py-2 font-medium">Compte d&apos;origine</th>
                  <th className="px-2 py-2 font-medium">Compte Marly</th>
                  <th className="px-2 py-2 font-medium">Intitulé</th>
                  <th className="px-2 py-2 text-right font-medium">Débit</th>
                  <th className="px-2 py-2 text-right font-medium">Crédit</th>
                </tr>
              </thead>
              <tbody>
                {lignes.slice(0, 300).map((l) => (
                  <tr key={l.numero} className={`border-t border-line ${l.erreur ? "bg-danger-bg" : ""}`}>
                    <td className="px-2 py-1.5 tabular-nums text-muted">{l.numero}</td>
                    <td className="px-2 py-1.5 tabular-nums">{l.brut}</td>
                    <td className="px-2 py-1.5 font-medium tabular-nums">{l.erreur ? <span className="text-danger-ink">{l.erreur}</span> : l.compte}</td>
                    <td className="px-2 py-1.5">{l.intitule}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{l.debit ? formatMontant(l.debit) : ""}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{l.credit ? formatMontant(l.credit) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13px] leading-[19px] text-muted">
            Marly passe une seule écriture d&apos;ouverture au journal OD, à la date choisie. Les comptes absents du plan SYSCOHADA sont ajoutés au plan du dossier avec leur intitulé.
            Une seule reprise est possible par date.
          </p>
          {manquants.length > 0 && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              Choisis la colonne : {manquants.map((c) => c.libelle).join(", ")}.
            </p>
          )}
          {resultat?.erreur && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              {resultat.erreur}
            </p>
          )}
          <button
            type="button"
            disabled={enCours || !equilibree || valides.length < 2 || !date}
            onClick={importer}
            className="flex h-[52px] w-full items-center justify-center rounded-xl bg-action text-base font-bold text-white hover:bg-action-hover disabled:opacity-60"
          >
            {enCours ? "Reprise en cours…" : equilibree ? `Reprendre ${valides.length} comptes au ${date.split("-").reverse().join("/")}` : "La balance doit être équilibrée"}
          </button>
        </section>
      )}
    </div>
  );
}