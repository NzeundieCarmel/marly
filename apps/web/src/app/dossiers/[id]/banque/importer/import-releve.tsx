"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { formatMontant } from "@/lib/format";
import { importerReleve, type ResultatImportReleve } from "../actions";

type Champ = "date" | "libelle" | "debit" | "credit" | "montant" | "solde";

// Noms de colonnes des relevés courants (banques, Orange Money, MTN MoMo, Excel)
const CHAMPS: { champ: Champ; libelle: string; mots: string[] }[] = [
  { champ: "date", libelle: "Date", mots: ["date operation", "date op", "date comptable", "date", "date valeur", "jour"] },
  { champ: "libelle", libelle: "Libellé", mots: ["libelle", "libelle operation", "description", "designation", "operation", "nature", "details", "motif", "reference", "type operation", "type"] },
  { champ: "debit", libelle: "Débit (sorties)", mots: ["debit", "debits", "montant debit", "retrait", "retraits", "sortie", "sorties"] },
  { champ: "credit", libelle: "Crédit (entrées)", mots: ["credit", "credits", "montant credit", "versement", "depot", "depots", "entree", "entrees"] },
  { champ: "montant", libelle: "Montant unique (+ / -)", mots: ["montant", "amount", "valeur"] },
  { champ: "solde", libelle: "Solde", mots: ["solde", "nouveau solde", "solde apres", "balance"] },
];

const CHAMP_CLASSE = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-[15px] text-ink";
const ETIQUETTE = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

interface Ligne {
  numero: number;
  date: string;
  libelle: string;
  montant: number;
  solde: number | null;
  erreur: string | null;
}

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_.]/g, " ")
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

// Le séparateur est celui qui découpe le mieux les premières lignes (les relevés ont souvent un en-tête de banque)
function decouper(texte: string): string[][] {
  const lignes = texte.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim() !== "");
  if (lignes.length === 0) return [];
  const debut = lignes.slice(0, 15);
  const sep = ["\t", ";", ","]
    .map((s) => ({ s, n: Math.max(...debut.map((l) => decouperLigne(l, s).length)) }))
    .sort((a, b) => b.n - a.n)[0].s;
  return lignes.map((l) => decouperLigne(l, sep));
}

// « 1 250 000 », « 1.250.000,00 », « (15 000) » ou « 15 000- » pour un négatif : nombre, 0 si vide, NaN si illisible
function nombre(texte: string): number {
  let s = texte.replace(/[\s\u00a0\u202f]/g, "").replace(/(fcfa|xaf|cfa|f)$/i, "");
  if (!s || s === "-") return 0;
  let negatif = false;
  if (/^\(.*\)$/.test(s)) {
    negatif = true;
    s = s.slice(1, -1);
  } else if (/^\d.*-$/.test(s)) {
    negatif = true;
    s = s.slice(0, -1);
  }
  if (s.includes(",") && s.includes(".")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return Number.NaN;
  return negatif ? -n : n;
}

// 03/11/2026, 03-11-26, 03.11.2026, 2026-11-03, avec ou sans heure : AAAA-MM-JJ, ou null
function lireDate(texte: string): string | null {
  const s = texte.trim().split(/[ T]/)[0];
  let a: number;
  let m: number;
  let j: number;
  let r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (r) {
    [a, m, j] = [Number(r[1]), Number(r[2]), Number(r[3])];
  } else {
    r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s);
    if (!r) return null;
    [j, m, a] = [Number(r[1]), Number(r[2]), Number(r[3])];
    if (a < 100) a += 2000;
  }
  const d = new Date(Date.UTC(a, m - 1, j));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== j) return null;
  return d.toISOString().slice(0, 10);
}

// La ligne de titres : la première qui contient une colonne « date » et une autre colonne reconnue
function trouverEntetes(tableau: string[][]): number {
  for (let i = 0; i < Math.min(tableau.length, 20); i++) {
    const noms = tableau[i].map(normaliser);
    if (noms.some((n) => n.startsWith("date")) && noms.some((n) => /libelle|debit|credit|montant|description|operation/.test(n))) {
      return i;
    }
  }
  return 0;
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
  // Débit et crédit séparés : la colonne « montant » éventuelle n'est pas utilisée
  if (resultat.debit >= 0 || resultat.credit >= 0) resultat.montant = -1;
  return resultat;
}

const jjmmaaaa = (iso: string) => iso.split("-").reverse().join("/");

export function ImportReleve({ dossierId }: { dossierId: string }) {
  const [texte, setTexte] = useState("");
  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [colonnes, setColonnes] = useState<Record<Champ, number> | null>(null);
  const [inverser, setInverser] = useState(false);
  const [compte, setCompte] = useState("521");
  const [banque, setBanque] = useState("");
  const [soldeSaisi, setSoldeSaisi] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatImportReleve | null>(null);
  const [enCours, demarrer] = useTransition();

  const tableau = decouper(texte);
  const ligneEntetes = trouverEntetes(tableau);
  const entetes = tableau[ligneEntetes] ?? [];
  const donnees = tableau.slice(ligneEntetes + 1);
  const choix = colonnes ?? devinerColonnes(entetes);
  const avecMontantUnique = choix.montant >= 0;

  const lues: Ligne[] = donnees.map((cases, i) => {
    const lire = (c: Champ) => (choix[c] >= 0 ? (cases[choix[c]] ?? "") : "");
    const date = lireDate(lire("date"));
    let montant: number;
    if (avecMontantUnique) {
      montant = nombre(lire("montant"));
      if (inverser) montant = -montant;
    } else {
      // Au relevé, le débit est une sortie d'argent, le crédit une entrée
      const debit = nombre(lire("debit"));
      const credit = nombre(lire("credit"));
      montant = Number.isNaN(debit) || Number.isNaN(credit) ? Number.NaN : Math.abs(credit) - Math.abs(debit);
      if (inverser) montant = -montant;
    }
    const brutSolde = lire("solde");
    const solde = brutSolde ? nombre(brutSolde) : Number.NaN;
    return {
      numero: ligneEntetes + i + 2,
      date: date ?? "",
      libelle: lire("libelle").replace(/\s+/g, " ").slice(0, 200),
      montant: Number.isNaN(montant) ? 0 : Math.round(montant),
      solde: Number.isNaN(solde) ? null : Math.round(solde),
      erreur: !date ? "sans date" : Number.isNaN(montant) ? "montant illisible" : null,
    };
  });
  // Lignes sans date (solde initial, totaux, titres) : écartées sans bruit
  const lignes = lues.filter((l) => l.erreur !== "sans date");
  const valides = lignes.filter((l) => !l.erreur && l.montant !== 0);
  const erreurs = lignes.filter((l) => l.erreur);
  const entrees = valides.filter((l) => l.montant > 0).reduce((s, l) => s + l.montant, 0);
  const sorties = valides.filter((l) => l.montant < 0).reduce((s, l) => s - l.montant, 0);
  const dates = valides.map((l) => l.date).sort();
  const du = dates[0];
  const au = dates[dates.length - 1];

  // Solde final proposé : celui de la dernière opération dans l'ordre du relevé
  const avecSolde = valides.filter((l) => l.solde !== null);
  const croissant = avecSolde.length < 2 || avecSolde[0].date <= avecSolde[avecSolde.length - 1].date;
  const soldePropose = avecSolde.length === 0 ? null : (croissant ? avecSolde[avecSolde.length - 1] : avecSolde[0]).solde;
  const soldeTexte = soldeSaisi ?? (soldePropose === null ? "" : String(soldePropose));
  const soldeFinal = soldeTexte.trim() === "" ? null : nombre(soldeTexte);
  const compteValide = /^5[25]\d{0,8}$/.test(compte);
  const manquants = [
    choix.date < 0 ? "Date" : null,
    !avecMontantUnique && choix.debit < 0 && choix.credit < 0 ? "Débit et Crédit, ou Montant unique" : null,
  ].filter((x): x is string => x !== null);

  function reinitialiser() {
    setColonnes(null);
    setSoldeSaisi(null);
    setResultat(null);
  }

  function charger(fichier: File) {
    setNomFichier(fichier.name);
    reinitialiser();
    void fichier.arrayBuffer().then((octets) => {
      let contenu: string;
      try {
        contenu = new TextDecoder("utf-8", { fatal: true }).decode(octets);
      } catch {
        contenu = new TextDecoder("windows-1252").decode(octets);
      }
      setTexte(contenu.replace(/^\ufeff/, ""));
    });
  }

  function importer() {
    demarrer(async () => {
      const r = await importerReleve(dossierId, {
        compte,
        ...(banque.trim() ? { banque: banque.trim() } : {}),
        ...(nomFichier ? { nomFichier: nomFichier.slice(0, 120) } : {}),
        ...(soldeFinal !== null && !Number.isNaN(soldeFinal) ? { soldeFinal: Math.round(soldeFinal) } : {}),
        lignes: valides.map((l) => ({ date: l.date, libelle: l.libelle || "Opération", montant: l.montant })),
      });
      setResultat(r);
    });
  }

  if (resultat && !resultat.erreur && resultat.id) {
    return (
      <section role="status" className="flex flex-col gap-3 rounded-2xl bg-success-bg p-5 text-success-ink">
        <h2 className="text-lg font-bold">Relevé importé.</h2>
        <p className="text-sm">
          {resultat.importees} opération{(resultat.importees ?? 0) > 1 ? "s" : ""} importée{(resultat.importees ?? 0) > 1 ? "s" : ""}
          {resultat.doublons ? `, ${resultat.doublons} déjà présente${resultat.doublons > 1 ? "s" : ""} ignorée${resultat.doublons > 1 ? "s" : ""}` : ""}.{" "}
          {resultat.rapprochees
            ? `${resultat.rapprochees} retrouvée${resultat.rapprochees > 1 ? "s" : ""} dans la comptabilité.`
            : "Aucune écriture correspondante pour l'instant dans la comptabilité."}
        </p>
        <Link
          href={`/dossiers/${dossierId}/banque/${resultat.id}`}
          className="inline-flex h-11 items-center self-start rounded-xl bg-action px-[18px] text-[15px] font-bold text-white hover:bg-action-hover"
        >
          Traiter les opérations
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-bold">1. Le relevé</h2>
        <p className="text-sm text-muted">
          Télécharge le relevé en CSV depuis l&apos;espace en ligne de la banque ou de l&apos;opérateur. S&apos;il est en Excel, ouvre-le,
          sélectionne le tableau des opérations et colle-le ici.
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
              reinitialiser();
            }}
            rows={5}
            spellCheck={false}
            placeholder={"Date\tLibellé\tDébit\tCrédit\tSolde\n03/11/2026\tVIREMENT CLIENT ALPHA\t\t850000\t2350000\n05/11/2026\tFRAIS TENUE DE COMPTE\t5500\t\t2344500"}
            className="rounded-xl border border-line-strong bg-surface p-3 font-mono text-[13px] text-ink"
          />
        </label>
      </section>

      {tableau.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-lg font-bold">2. Les colonnes et le compte</h2>
          <p className="text-[13px] text-muted">Ligne des titres repérée : ligne {ligneEntetes + 1}.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CHAMPS.map((c) => (
              <label key={c.champ} className={ETIQUETTE}>
                {c.libelle}
                <select
                  value={choix[c.champ]}
                  onChange={(e) => setColonnes({ ...choix, [c.champ]: Number(e.target.value) })}
                  className={CHAMP_CLASSE}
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
          <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
            <input type="checkbox" checked={inverser} onChange={(e) => setInverser(e.target.checked)} className="h-5 w-5" />
            Inverser le sens (si les entrées d&apos;argent apparaissent en sorties dans l&apos;aperçu)
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={ETIQUETTE}>
              Compte de trésorerie
              <input
                value={compte}
                onChange={(e) => setCompte(e.target.value.replace(/\D/g, ""))}
                list="comptes-tresorerie"
                inputMode="numeric"
                className={`${CHAMP_CLASSE} ${compteValide ? "" : "border-danger-ink"}`}
              />
              <datalist id="comptes-tresorerie">
                <option value="521">Banques locales</option>
                <option value="552">Monnaie électronique (mobile money)</option>
              </datalist>
            </label>
            <label className={ETIQUETTE}>
              Banque ou opérateur (facultatif)
              <input
                value={banque}
                onChange={(e) => setBanque(e.target.value)}
                maxLength={80}
                placeholder="Afriland, SGC, Orange Money…"
                className={CHAMP_CLASSE}
              />
            </label>
            <label className={ETIQUETTE}>
              Solde à la fin du relevé (FCFA)
              <input
                value={soldeTexte}
                onChange={(e) => setSoldeSaisi(e.target.value)}
                inputMode="numeric"
                placeholder="Recopie le solde final"
                className={`${CHAMP_CLASSE} text-right tabular-nums`}
              />
            </label>
          </div>
          <p className="text-[13px] text-muted">
            521 pour un compte en banque, 552 pour Orange Money ou MTN MoMo. Le solde final sert à l&apos;état de rapprochement.
          </p>
        </section>
      )}

      {lignes.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-lg font-bold">3. Vérification</h2>
          <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-neutral-bg p-4 text-sm tabular-nums text-neutral-ink">
            <span>
              <strong>{valides.length}</strong> opération{valides.length > 1 ? "s" : ""}
            </span>
            {du && <span>du {jjmmaaaa(du)} au {jjmmaaaa(au)}</span>}
            <span>Entrées {formatMontant(entrees)}</span>
            <span>Sorties {formatMontant(sorties)}</span>
          </div>
          {erreurs.length > 0 && (
            <p className="text-sm text-danger-ink">
              {erreurs.length} ligne{erreurs.length > 1 ? "s" : ""} au montant illisible, non importée{erreurs.length > 1 ? "s" : ""} : ligne
              {erreurs.length > 1 ? "s" : ""} {erreurs.slice(0, 8).map((l) => l.numero).join(", ")}
              {erreurs.length > 8 ? "…" : ""}.
            </p>
          )}
          <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-surface text-left text-muted">
                <tr>
                  <th className="px-2 py-2 font-medium">Date</th>
                  <th className="px-2 py-2 font-medium">Libellé</th>
                  <th className="px-2 py-2 text-right font-medium">Sortie</th>
                  <th className="px-2 py-2 text-right font-medium">Entrée</th>
                </tr>
              </thead>
              <tbody>
                {lignes.slice(0, 300).map((l) => (
                  <tr key={l.numero} className={`border-t border-line ${l.erreur ? "bg-danger-bg" : ""}`}>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{jjmmaaaa(l.date)}</td>
                    <td className="px-2 py-1.5">{l.erreur ? <span className="text-danger-ink">{l.erreur}</span> : l.libelle}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{l.montant < 0 ? formatMontant(-l.montant) : ""}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{l.montant > 0 ? formatMontant(l.montant) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {manquants.length > 0 && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              Choisis la colonne : {manquants.join(", ")}.
            </p>
          )}
          {!compteValide && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              Le compte doit commencer par 52 (banque) ou 55 (monnaie électronique).
            </p>
          )}
          {resultat?.erreur && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              {resultat.erreur}
            </p>
          )}
          <button
            type="button"
            disabled={enCours || valides.length === 0 || manquants.length > 0 || !compteValide || valides.length > 2000}
            onClick={importer}
            className="flex h-[52px] w-full items-center justify-center rounded-xl bg-action text-base font-bold text-white hover:bg-action-hover disabled:opacity-60"
          >
            {enCours
              ? "Import en cours…"
              : valides.length > 2000
                ? "2 000 opérations au plus par import"
                : `Importer ${valides.length} opération${valides.length > 1 ? "s" : ""}`}
          </button>
        </section>
      )}
    </div>
  );
}