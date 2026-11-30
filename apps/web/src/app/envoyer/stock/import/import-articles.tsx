"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatMontant } from "@/lib/format";
import { importerLot } from "../actions";
import { UNITES } from "../affichage";

type Champ = "reference" | "nom" | "prixVente" | "cout" | "quantite" | "categorie" | "unite";

// Noms de colonnes reconnus : exports Sage (AR_Ref, AR_Design…), Excel, autres logiciels de caisse
const CHAMPS: { champ: Champ; libelle: string; obligatoire: boolean; mots: string[] }[] = [
  { champ: "reference", libelle: "Référence", obligatoire: true, mots: ["ar_ref", "reference", "ref", "code article", "codearticle", "code"] },
  { champ: "nom", libelle: "Désignation", obligatoire: true, mots: ["ar_design", "designation", "libelle", "nom", "article", "produit"] },
  { champ: "prixVente", libelle: "Prix de vente", obligatoire: true, mots: ["ar_prixven", "prix de vente", "prix vente", "prixvente", "pv", "prix ttc", "prix"] },
  { champ: "cout", libelle: "Prix d'achat (coût)", obligatoire: false, mots: ["ar_prixach", "prix d'achat", "prix achat", "prixachat", "pa", "cmup", "cump", "cout", "prix de revient"] },
  { champ: "quantite", libelle: "Stock (quantité)", obligatoire: false, mots: ["as_qtesto", "stock reel", "stock", "quantite", "qte"] },
  { champ: "categorie", libelle: "Famille / catégorie", obligatoire: false, mots: ["fa_codefamille", "famille", "categorie", "rayon"] },
  { champ: "unite", libelle: "Unité", obligatoire: false, mots: ["ar_unitevente", "unite", "conditionnement"] },
];

const LOT = 100;
const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,29}$/;
const CHAMP_CLASSE = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-[15px] text-ink";
const ETIQUETTE = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";
const BOUTON =
  "flex h-[52px] w-full items-center justify-center rounded-xl bg-action text-base font-bold text-white hover:bg-action-hover disabled:opacity-60";

interface Ligne {
  numero: number;
  reference: string;
  nom: string;
  prixVente: number | null;
  cout: number | null;
  quantite: number | null;
  categorie: string;
  unite: string;
  erreurs: string[];
  avertissements: string[];
}

interface Bilan {
  crees: number;
  ignores: { reference: string; raison: string }[];
  erreur: string | null;
}

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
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

// Séparateur deviné sur la première ligne : tabulation (copier-coller d'Excel), point-virgule ou virgule
function decouper(texte: string): string[][] {
  const lignes = texte.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim() !== "");
  if (lignes.length === 0) return [];
  const sep = ["\t", ";", ","].map((s) => ({ s, n: lignes[0].split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  return lignes.map((l) => decouperLigne(l, sep));
}

// « 1 250 », « 1.250,50 », « 1,250.50 », « 1250 FCFA » : nombre, null si vide, NaN si illisible
function nombre(texte: string): number | null {
  let s = texte.replace(/[\s  ]/g, "").replace(/(fcfa|xaf|cfa)$/i, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else {
    s = s.replace(",", ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : Number.NaN;
}

function nettoyerReference(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[^A-Z0-9]+/, "")
    .slice(0, 30)
    .replace(/-$/, "");
}

const ALIAS_UNITES: Record<string, string> = { u: "unité", un: "unité", pce: "unité", piece: "unité", pc: "unité", l: "litre", lt: "litre", m: "mètre", ml: "mètre", sac: "sac", ctn: "carton", pqt: "paquet" };

function unite(texte: string): string {
  const t = normaliser(texte);
  if (!t) return "unité";
  const connue = UNITES.find((u) => normaliser(u) === t || normaliser(u) + "s" === t);
  return connue ?? ALIAS_UNITES[t] ?? "unité";
}

// Colonnes du fichier rapprochées des champs Marly : d'abord les noms exacts, puis les noms qui contiennent le mot
function devinerColonnes(entetes: string[]): Record<Champ, number> {
  const noms = entetes.map(normaliser);
  const pris = new Set<number>();
  const resultat = {} as Record<Champ, number>;
  for (const passe of ["exact", "contient"] as const) {
    for (const c of CHAMPS) {
      if (resultat[c.champ] !== undefined) continue;
      for (const mot of c.mots) {
        const m = normaliser(mot);
        if (passe === "contient" && m.length <= 4) continue;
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

export function ImportArticles({ dossierId }: { dossierId: string }) {
  const [texte, setTexte] = useState("");
  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [avecEntetes, setAvecEntetes] = useState(true);
  const [colonnes, setColonnes] = useState<Record<Champ, number> | null>(null);
  const [tva, setTva] = useState<"1925" | "0">("1925");
  const [prixHt, setPrixHt] = useState(false);
  const [avecStock, setAvecStock] = useState(true);
  const [progression, setProgression] = useState<number | null>(null);
  const [bilan, setBilan] = useState<Bilan | null>(null);

  const tableau = useMemo(() => decouper(texte), [texte]);
  const entetes = avecEntetes ? (tableau[0] ?? []) : (tableau[0] ?? []).map((_, i) => `Colonne ${i + 1}`);
  const donnees = avecEntetes ? tableau.slice(1) : tableau;
  const choix = colonnes ?? devinerColonnes(entetes);

  const lignes: Ligne[] = (() => {
    const vues = new Set<string>();
    return donnees.map((cases, i) => {
      const lire = (c: Champ) => (choix[c] >= 0 ? (cases[choix[c]] ?? "") : "");
      const erreurs: string[] = [];
      const avertissements: string[] = [];
      const brute = lire("reference");
      const reference = nettoyerReference(brute);
      if (!reference || !REFERENCE.test(reference)) erreurs.push("référence manquante ou illisible");
      else if (vues.has(reference)) erreurs.push("référence en double dans le fichier");
      else {
        vues.add(reference);
        if (reference !== brute.trim().toUpperCase()) avertissements.push(`référence devenue ${reference}`);
      }
      const nom = lire("nom").slice(0, 80);
      if (nom.length < 2) erreurs.push("désignation manquante");
      let prixVente = nombre(lire("prixVente"));
      if (prixVente === null || Number.isNaN(prixVente) || prixVente < 0) {
        erreurs.push("prix de vente illisible");
        prixVente = null;
      } else {
        if (prixHt && tva === "1925") prixVente = prixVente * 1.1925;
        prixVente = Math.round(prixVente);
        if (prixVente > 100_000_000) erreurs.push("prix de vente trop élevé");
      }
      let cout = nombre(lire("cout"));
      if (cout !== null && (Number.isNaN(cout) || cout < 0)) {
        avertissements.push("prix d'achat illisible, ignoré");
        cout = null;
      }
      if (cout !== null) cout = Math.round(cout);
      let quantite = nombre(lire("quantite"));
      if (quantite !== null && (Number.isNaN(quantite) || quantite < 0)) {
        avertissements.push("stock illisible ou négatif, mis à 0");
        quantite = 0;
      }
      if (quantite !== null && !Number.isInteger(quantite)) {
        avertissements.push("stock arrondi à l'unité");
        quantite = Math.round(quantite);
      }
      if (avecStock && quantite && quantite > 0 && cout === null) avertissements.push("stock sans prix d'achat : marge surestimée");
      return {
        numero: i + (avecEntetes ? 2 : 1),
        reference,
        nom,
        prixVente,
        cout,
        quantite,
        categorie: lire("categorie").slice(0, 40),
        unite: unite(lire("unite")),
        erreurs,
        avertissements,
      };
    });
  })();

  const valides = lignes.filter((l) => l.erreurs.length === 0);
  const manquants = CHAMPS.filter((c) => c.obligatoire && choix[c.champ] < 0);

  function charger(fichier: File) {
    setNomFichier(fichier.name);
    setColonnes(null);
    setBilan(null);
    fichier.arrayBuffer().then((octets) => {
      // Les exports Sage sont souvent en Windows-1252 : on essaie l'UTF-8, sinon on bascule
      let contenu: string;
      try {
        contenu = new TextDecoder("utf-8", { fatal: true }).decode(octets);
      } catch {
        contenu = new TextDecoder("windows-1252").decode(octets);
      }
      setTexte(contenu.replace(/^﻿/, ""));
    });
  }

  async function importer() {
    setBilan(null);
    let crees = 0;
    const ignores: Bilan["ignores"] = [];
    for (let debut = 0; debut < valides.length; debut += LOT) {
      setProgression(Math.round((debut / valides.length) * 100));
      const lot = valides.slice(debut, debut + LOT).map((l) => {
        const stock = avecStock && l.quantite ? l.quantite : 0;
        return {
          reference: l.reference,
          nom: l.nom,
          categorie: l.categorie || undefined,
          unite: l.unite,
          prixVente: l.prixVente ?? 0,
          tauxTva: tva === "0" ? 0 : 1925,
          suiviStock: true,
          seuilAlerte: 0,
          quantiteInitiale: stock,
          coutInitial: stock > 0 ? (l.cout ?? 0) : (l.cout ?? undefined),
        };
      });
      const r = await importerLot(dossierId, lot);
      crees += r.crees;
      ignores.push(...r.ignores);
      if (r.erreur) {
        setBilan({ crees, ignores, erreur: r.erreur });
        setProgression(null);
        return;
      }
    }
    setProgression(null);
    setBilan({ crees, ignores, erreur: null });
  }

  if (bilan && !bilan.erreur) {
    return (
      <section role="status" className="flex flex-col gap-3 rounded-2xl bg-success-bg p-4 text-success-ink">
        <h2 className="text-base font-bold">{formatMontant(bilan.crees)} article{bilan.crees > 1 ? "s" : ""} importé{bilan.crees > 1 ? "s" : ""}.</h2>
        {bilan.ignores.length > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <p>{bilan.ignores.length} ligne{bilan.ignores.length > 1 ? "s" : ""} ignorée{bilan.ignores.length > 1 ? "s" : ""} :</p>
            <ul className="max-h-48 overflow-y-auto rounded-xl bg-surface p-2 text-ink">
              {bilan.ignores.slice(0, 100).map((x, i) => (
                <li key={`${x.reference}-${i}`}>
                  {x.reference} : {x.raison}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href="/envoyer/stock" className={BOUTON}>
          Voir mon stock
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-base font-bold text-heading">1. Le fichier</h2>
        <p className="text-sm text-muted">
          Exportez vos articles depuis Sage (ou Excel) au format CSV ou texte, ou copiez les lignes dans Excel et collez-les ci-dessous.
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
          Ou collez ici les lignes copiées depuis Excel
          <textarea
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value);
              setColonnes(null);
              setBilan(null);
            }}
            rows={5}
            spellCheck={false}
            placeholder={"Référence\tDésignation\tPrix de vente\tPrix d'achat\tStock\nRIZ-25\tRiz parfumé 25 kg\t17500\t14000\t12"}
            className="rounded-xl border border-line-strong bg-surface p-3 font-mono text-[13px] text-ink"
          />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
          <input type="checkbox" checked={avecEntetes} onChange={(e) => { setAvecEntetes(e.target.checked); setColonnes(null); }} className="h-5 w-5" />
          La première ligne contient les titres des colonnes
        </label>
      </section>

      {tableau.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-base font-bold text-heading">2. Les colonnes</h2>
          <p className="text-sm text-muted">Marly a deviné les colonnes. Corrigez si besoin.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {CHAMPS.map((c) => (
              <label key={c.champ} className={ETIQUETTE}>
                {c.libelle}
                {c.obligatoire ? " (obligatoire)" : ""}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={ETIQUETTE}>
              TVA sur la vente
              <select value={tva} onChange={(e) => setTva(e.target.value === "0" ? "0" : "1925")} className={CHAMP_CLASSE}>
                <option value="1925">19,25 % pour tous les articles</option>
                <option value="0">Sans TVA</option>
              </select>
            </label>
            <label className={ETIQUETTE}>
              Les prix de vente du fichier sont
              <select value={prixHt ? "HT" : "TTC"} onChange={(e) => setPrixHt(e.target.value === "HT")} className={CHAMP_CLASSE}>
                <option value="TTC">TTC (taxes comprises)</option>
                <option value="HT">Hors taxes : Marly ajoute la TVA</option>
              </select>
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
            <input type="checkbox" checked={avecStock} onChange={(e) => setAvecStock(e.target.checked)} className="h-5 w-5" />
            Reprendre les quantités en stock (au prix d&apos;achat du fichier)
          </label>
        </section>
      )}

      {lignes.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-base font-bold text-heading">3. Vérification</h2>
          <p className="text-sm tabular-nums">
            <strong>{formatMontant(valides.length)}</strong> article{valides.length > 1 ? "s" : ""} prêt{valides.length > 1 ? "s" : ""} ·{" "}
            <span className={lignes.length - valides.length > 0 ? "text-danger-ink" : "text-muted"}>
              {formatMontant(lignes.length - valides.length)} ligne{lignes.length - valides.length > 1 ? "s" : ""} en erreur
            </span>
          </p>
          <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-surface text-left text-muted">
                <tr>
                  <th className="px-2 py-2 font-medium">Ligne</th>
                  <th className="px-2 py-2 font-medium">Référence</th>
                  <th className="px-2 py-2 font-medium">Désignation</th>
                  <th className="px-2 py-2 text-right font-medium">Prix TTC</th>
                  <th className="px-2 py-2 text-right font-medium">Coût</th>
                  <th className="px-2 py-2 text-right font-medium">Stock</th>
                  <th className="px-2 py-2 font-medium">Remarque</th>
                </tr>
              </thead>
              <tbody>
                {lignes.slice(0, 200).map((l) => (
                  <tr key={l.numero} className={`border-t border-line ${l.erreurs.length ? "bg-danger-bg" : ""}`}>
                    <td className="px-2 py-1.5 tabular-nums text-muted">{l.numero}</td>
                    <td className="px-2 py-1.5">{l.reference}</td>
                    <td className="px-2 py-1.5">{l.nom}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{l.prixVente === null ? "" : formatMontant(l.prixVente)}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{l.cout === null ? "" : formatMontant(l.cout)}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{avecStock && l.quantite !== null ? formatMontant(l.quantite) : ""}</td>
                    <td className={`px-2 py-1.5 ${l.erreurs.length ? "text-danger-ink" : "text-warning-ink"}`}>
                      {[...l.erreurs, ...l.avertissements].join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lignes.length > 200 && <p className="text-sm text-muted">Seules les 200 premières lignes sont affichées ; toutes seront importées.</p>}
          <p className="text-[13px] leading-[19px] text-muted">
            Les lignes en erreur ne sont pas importées. Une référence déjà présente dans votre stock est ignorée : rien n&apos;est écrasé.
          </p>
          {manquants.length > 0 && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              Choisissez la colonne : {manquants.map((c) => c.libelle).join(", ")}.
            </p>
          )}
          {bilan?.erreur && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
              {bilan.erreur} ({formatMontant(bilan.crees)} article{bilan.crees > 1 ? "s" : ""} importé{bilan.crees > 1 ? "s" : ""} avant l&apos;erreur.)
            </p>
          )}
          <button type="button" disabled={progression !== null || valides.length === 0 || manquants.length > 0} onClick={importer} className={BOUTON}>
            {progression !== null ? `Import en cours… ${progression} %` : `Importer ${formatMontant(valides.length)} article${valides.length > 1 ? "s" : ""}`}
          </button>
        </section>
      )}
    </div>
  );
}