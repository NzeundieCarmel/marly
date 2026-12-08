"use client";

import { useActionState, useMemo, useState } from "react";
import type { ModeCaisse } from "@/lib/api";
import { formatMontant } from "@/lib/format";
import { encaisser, encaisserFacture, fermerCaisse, mouvementCaisse, ouvrirCaisse, type EtatCaisse } from "./actions";
import { DEPENSES, NATURES, type NatureMouvement } from "./libelles";

const INITIAL: EtatCaisse = { erreur: null };
const CHAMP = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-[16px] text-ink";
const ETIQUETTE = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";
const BOUTON =
  "flex h-[52px] w-full items-center justify-center rounded-xl bg-action text-base font-bold text-white hover:bg-action-hover disabled:opacity-60";
const CHOIX =
  "flex h-12 cursor-pointer items-center justify-center rounded-xl border border-line-strong bg-surface px-1 text-center text-sm leading-4 has-[:checked]:border-action has-[:checked]:bg-action has-[:checked]:font-bold has-[:checked]:text-white";
const PETIT =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface text-lg font-bold text-ink hover:bg-survol";
const MODES: { valeur: ModeCaisse; libelle: string }[] = [
  { valeur: "ESPECES", libelle: "Espèces" },
  { valeur: "MTN_MOMO", libelle: "MTN MoMo" },
  { valeur: "ORANGE_MONEY", libelle: "Orange Money" },
];

function Erreur({ texte }: { texte: string | null }) {
  if (!texte) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
      {texte}
    </p>
  );
}

export interface ArticleCaisse {
  id: string;
  nom: string;
  reference: string;
  categorie: string | null;
  prixVente: number;
  suiviStock: boolean;
  quantite: number;
  unite: string;
}

export function OuvrirCaisse({ dossierId, nomPropose }: { dossierId: string; nomPropose?: string | null }) {
  const [etat, action, enCours] = useActionState(ouvrirCaisse, INITIAL);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <input type="hidden" name="dossierId" value={dossierId} />
      <h2 className="text-base font-bold text-heading">Ouvrir la caisse</h2>
      <label className={ETIQUETTE}>
        Votre nom (la personne qui ouvre la caisse)
        <input
          name="nom"
          required
          minLength={2}
          maxLength={60}
          autoComplete="name"
          defaultValue={nomPropose ?? ""}
          placeholder="Par exemple : Jeanne"
          className={CHAMP}
        />
      </label>
      <label className={ETIQUETTE}>
        Fond de caisse (espèces dans le tiroir, en FCFA)
        <input name="fondInitial" inputMode="numeric" required placeholder="0" className={`${CHAMP} tabular-nums`} />
      </label>
      <Erreur texte={etat.erreur} />
      <button type="submit" disabled={enCours} className={BOUTON}>
        {enCours ? "Ouverture…" : "Ouvrir la caisse"}
      </button>
    </form>
  );
}

export function FermerCaisse({
  dossierId,
  attendu,
  nomPropose,
}: {
  dossierId: string;
  attendu: number;
  nomPropose?: string | null;
}) {
  const [etat, action, enCours] = useActionState(fermerCaisse, INITIAL);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="dossierId" value={dossierId} />
      <label className={ETIQUETTE}>
        Votre nom (la personne qui clôture la caisse)
        <input
          name="nom"
          required
          minLength={2}
          maxLength={60}
          autoComplete="name"
          defaultValue={nomPropose ?? ""}
          placeholder="Par exemple : Jeanne"
          className={CHAMP}
        />
      </label>
      <label className={ETIQUETTE}>
        Espèces comptées dans le tiroir (FCFA)
        <input name="especesComptees" inputMode="numeric" required placeholder={formatMontant(attendu)} className={`${CHAMP} tabular-nums`} />
      </label>
      <Erreur texte={etat.erreur} />
      <button type="submit" disabled={enCours} className={BOUTON}>
        {enCours ? "Clôture…" : "Clôturer la caisse"}
      </button>
    </form>
  );
}

// Au-delà de ce nombre d'articles, on cherche plutôt que de parcourir des tuiles
const TUILES_MAX = 12;

export function PointDeVente({ dossierId, articles }: { dossierId: string; articles: ArticleCaisse[] }) {
  const [etat, action, enCours] = useActionState(encaisser, INITIAL);
  const [panier, setPanier] = useState<Record<string, number>>({});
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeCaisse>("ESPECES");
  const [recu, setRecu] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [prix, setPrix] = useState<Record<string, string>>({});

  const categories = useMemo(
    () => [...new Set(articles.map((a) => a.categorie).filter((c): c is string => Boolean(c)))].sort(),
    [articles],
  );
  const q = recherche.trim().toLowerCase();
  const filtres = articles.filter(
    (a) =>
      (!categorie || a.categorie === categorie) &&
      (!q || a.nom.toLowerCase().includes(q) || a.reference.toLowerCase().includes(q)),
  );
  // Peu d'articles : toutes les tuiles. Beaucoup : seulement le résultat d'une recherche ou d'une catégorie
  const parcourir = !q && !categorie && articles.length > TUILES_MAX;
  const visibles = parcourir ? [] : filtres.slice(0, 24);
  // Prix négocié au comptoir : celui de la fiche est proposé, le vendeur peut le changer pour ce ticket
  const saisiePrix = (a: ArticleCaisse) => (prix[a.id] ?? "").replace(/[\s\u00a0\u202f]/g, "");
  const prixDe = (a: ArticleCaisse): number => (/^\d+$/.test(saisiePrix(a)) ? Number(saisiePrix(a)) : a.prixVente);
  const lignes = articles
    .filter((a) => (panier[a.id] ?? 0) > 0)
    .map((a) => ({ article: a, quantite: panier[a.id], prixUnitaire: prixDe(a) }));
  const total = lignes.reduce((s, l) => s + l.prixUnitaire * l.quantite, 0);
  const prixInvalide = lignes.some((l) => saisiePrix(l.article) !== "" && !/^\d+$/.test(saisiePrix(l.article)));
  const recuNombre = Number(recu.replace(/[\s  ]/g, ""));
  const monnaie = mode === "ESPECES" && recu !== "" && Number.isFinite(recuNombre) ? recuNombre - total : null;

  const changer = (a: ArticleCaisse, delta: number): boolean => {
    const actuel = panier[a.id] ?? 0;
    if (delta > 0 && a.suiviStock && actuel + delta > a.quantite) {
      setMessage(`Stock épuisé pour ${a.nom} (${formatMontant(a.quantite)} ${a.unite} en stock).`);
      return false;
    }
    setPanier((p) => ({ ...p, [a.id]: Math.max(0, (p[a.id] ?? 0) + delta) }));
    setMessage(null);
    return true;
  };

  // Entrée (clavier ou lecteur de code-barres) : la référence exacte, ou le seul article trouvé, part au ticket
  const ajouterSaisie = () => {
    const t = recherche.trim().toUpperCase();
    if (!t) return;
    const exact = articles.find((a) => a.reference.toUpperCase() === t);
    const cible = exact ?? (filtres.length === 1 ? filtres[0] : undefined);
    if (cible) {
      if (changer(cible, 1)) setRecherche("");
      return;
    }
    setMessage(filtres.length > 1 ? "Plusieurs articles correspondent : touchez le bon." : `Aucun article « ${recherche.trim()} ».`);
  };

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label className={ETIQUETTE} htmlFor="recherche-caisse">
            Ajouter un article : tapez sa référence puis Entrée, ou scannez son code-barres
          </label>
          <input
            id="recherche-caisse"
            type="search"
            autoFocus
            autoComplete="off"
            enterKeyHint="done"
            value={recherche}
            onChange={(e) => {
              setRecherche(e.target.value);
              setMessage(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                ajouterSaisie();
              }
            }}
            placeholder="Référence, nom ou code-barres"
            className={CHAMP}
          />
          {message && (
            <p role="status" className="text-sm text-warning-ink">
              {message}
            </p>
          )}
          {categories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Catégories">
              {[null, ...categories].map((c) => (
                <button
                  key={c ?? "tout"}
                  type="button"
                  aria-pressed={categorie === c}
                  onClick={() => setCategorie(c)}
                  className={`h-10 shrink-0 rounded-full border px-4 text-sm ${categorie === c ? "border-action bg-action font-bold text-white" : "border-line-strong bg-surface text-ink"}`}
                >
                  {c ?? "Tout"}
                </button>
              ))}
            </div>
          )}
        </div>

        {articles.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
            Aucun article. Ajoutez d&apos;abord vos articles dans l&apos;onglet Stock.
          </p>
        ) : parcourir ? (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-sm text-muted">
            {formatMontant(articles.length)} articles : tapez quelques lettres du nom ou la référence, ou choisissez une catégorie.
          </p>
        ) : visibles.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">Aucun article ne correspond.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {visibles.map((a) => {
              const epuise = a.suiviStock && a.quantite - (panier[a.id] ?? 0) <= 0;
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={epuise}
                  onClick={() => changer(a, 1)}
                  className="flex min-h-[96px] flex-col items-start gap-1 rounded-2xl border border-line bg-surface p-3 text-left hover:bg-survol disabled:opacity-50"
                >
                  <span className="text-[14px] font-medium leading-5 text-ink">{a.nom}</span>
                  <span className="text-[12px] text-muted">{a.reference}</span>
                  <span className="text-[16px] font-bold tabular-nums text-heading">{formatMontant(a.prixVente)} FCFA</span>
                  {a.suiviStock && (
                    <span className={`text-[12px] tabular-nums ${a.quantite <= 0 ? "text-danger-ink" : "text-muted"}`}>
                      {a.quantite <= 0 ? "Rupture" : `${formatMontant(a.quantite)} ${a.unite} en stock`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {!parcourir && filtres.length > visibles.length && (
          <p className="text-sm text-muted">
            {formatMontant(filtres.length - visibles.length)} autres articles : précisez la recherche.
          </p>
        )}
      </div>

      <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 lg:sticky lg:top-20">
        <input type="hidden" name="dossierId" value={dossierId} />
        <input type="hidden" name="lignes" value={JSON.stringify(lignes.map((l) => ({ articleId: l.article.id, quantite: l.quantite, prixUnitaire: l.prixUnitaire })))} />
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold text-heading">Ticket</h2>
          {lignes.length > 0 && (
            <button type="button" onClick={() => {
                setPanier({});
                setPrix({});
              }} className="h-11 px-2 text-sm font-bold text-action">
              Vider
            </button>
          )}
        </div>
        {lignes.length === 0 ? (
          <p className="text-sm text-muted">Tapez une référence ou touchez un article pour l&apos;ajouter.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {lignes.map(({ article: a, quantite, prixUnitaire }) => (
              <li key={a.id} className="flex items-center gap-2 py-2">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-[14px] text-ink">{a.nom}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                    <label className="sr-only" htmlFor={`prix-${a.id}`}>
                      Prix unitaire de {a.nom}
                    </label>
                    <input
                      id={`prix-${a.id}`}
                      inputMode="numeric"
                      value={prix[a.id] ?? String(a.prixVente)}
                      onChange={(e) => setPrix((p) => ({ ...p, [a.id]: e.target.value }))}
                      onFocus={(e) => e.target.select()}
                      className={`h-10 w-24 rounded-lg border px-2 text-right text-[14px] tabular-nums text-ink ${prixUnitaire !== a.prixVente ? "border-action bg-info-bg" : "border-line-strong bg-surface"}`}
                    />
                    <span className="tabular-nums">
                      × {quantite} = {formatMontant(prixUnitaire * quantite)} FCFA
                    </span>
                  </span>
                  {prixUnitaire !== a.prixVente && (
                    <span className="text-[12px] text-info-ink">Prix habituel : {formatMontant(a.prixVente)} FCFA</span>
                  )}
                </span>
                <button type="button" aria-label={`Retirer un ${a.nom}`} onClick={() => changer(a, -1)} className={PETIT}>
                  −
                </button>
                <span className="w-7 text-center font-bold tabular-nums">{quantite}</span>
                <button
                  type="button"
                  aria-label={`Ajouter un ${a.nom}`}
                  disabled={a.suiviStock && quantite >= a.quantite}
                  onClick={() => changer(a, 1)}
                  className={`${PETIT} disabled:opacity-50`}
                >
                  +
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-base font-bold text-heading">Total TTC</span>
          <span className="text-[22px] font-bold tabular-nums text-heading">{formatMontant(total)} FCFA</span>
        </div>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[13px] font-medium text-muted">Paiement</legend>
          <div className="grid grid-cols-3 gap-2">
            {MODES.map((m) => (
              <label key={m.valeur} className={CHOIX}>
                <input type="radio" name="mode" value={m.valeur} checked={mode === m.valeur} onChange={() => setMode(m.valeur)} className="sr-only" />
                {m.libelle}
              </label>
            ))}
          </div>
        </fieldset>

        {mode === "ESPECES" && (
          <div className="grid grid-cols-2 items-end gap-3">
            <label className={ETIQUETTE}>
              Montant reçu (facultatif)
              <input name="montantRecu" inputMode="numeric" value={recu} onChange={(e) => setRecu(e.target.value)} placeholder="FCFA" className={`${CHAMP} tabular-nums`} />
            </label>
            <p className="pb-3 text-sm text-muted" aria-live="polite">
              {monnaie === null ? "" : monnaie < 0 ? <span className="text-danger-ink">Il manque {formatMontant(-monnaie)} FCFA</span> : <>Monnaie : <strong className="tabular-nums text-ink">{formatMontant(monnaie)} FCFA</strong></>}
            </p>
          </div>
        )}

        <Erreur texte={etat.erreur} />
        <button type="submit" disabled={enCours || total <= 0 || prixInvalide || (monnaie !== null && monnaie < 0)} className={BOUTON}>
          {enCours ? "Encaissement…" : `Encaisser ${formatMontant(total)} FCFA`}
        </button>
      </form>
    </div>
  );
}

export function FormulaireMouvementCaisse({ dossierId, especes }: { dossierId: string; especes: number }) {
  const [etat, action, enCours] = useActionState(mouvementCaisse, INITIAL);
  const [nature, setNature] = useState<NatureMouvement>("DEPENSE");
  const choisie = NATURES.find((n) => n.valeur === nature);
  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
      <input type="hidden" name="dossierId" value={dossierId} />
      <p className="text-sm text-muted tabular-nums">Espèces dans la caisse : {formatMontant(especes)} FCFA</p>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[13px] font-medium text-muted">Type de mouvement</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {NATURES.map((n) => (
            <label key={n.valeur} className={`${CHOIX} justify-start gap-2 px-3 text-left`}>
              <input type="radio" name="nature" value={n.valeur} checked={nature === n.valeur} onChange={() => setNature(n.valeur)} className="sr-only" />
              <span aria-hidden="true" className="font-bold">{n.entree ? "+" : "−"}</span>
              {n.libelle}
            </label>
          ))}
        </div>
        {choisie && <p className="text-[13px] text-muted">{choisie.aide}</p>}
      </fieldset>
      {nature === "DEPENSE" && (
        <label className={ETIQUETTE}>
          Type de dépense
          <select name="compte" required defaultValue="" className={CHAMP}>
            <option value="" disabled>Choisir…</option>
            {DEPENSES.map((d) => (
              <option key={d.compte} value={d.compte}>{d.libelle}</option>
            ))}
          </select>
        </label>
      )}
      <label className={ETIQUETTE}>
        Montant (FCFA)
        <input name="montant" inputMode="numeric" required placeholder="0" className={`${CHAMP} tabular-nums`} />
      </label>
      <label className={ETIQUETTE}>
        Motif
        <input name="libelle" required minLength={2} maxLength={120} placeholder="Par exemple : taxi pour livrer un client" className={CHAMP} />
      </label>
      <Erreur texte={etat.erreur} />
      <button type="submit" disabled={enCours} className={BOUTON}>
        {enCours ? "Enregistrement…" : choisie?.entree ? "Enregistrer l'entrée d'argent" : "Enregistrer la sortie d'argent"}
      </button>
    </form>
  );
}

export function EncaisserFacture({ factureId, reste }: { factureId: string; reste: number }) {
  const [etat, action, enCours] = useActionState(encaisserFacture, INITIAL);
  const [mode, setMode] = useState<ModeCaisse>("ESPECES");
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="factureId" value={factureId} />
      <div className="grid grid-cols-3 gap-2">
        {MODES.map((m) => (
          <label key={m.valeur} className={CHOIX}>
            <input type="radio" name="mode" value={m.valeur} checked={mode === m.valeur} onChange={() => setMode(m.valeur)} className="sr-only" />
            {m.libelle}
          </label>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <label className={ETIQUETTE}>
          Montant reçu (FCFA)
          <input name="montant" inputMode="numeric" required defaultValue={String(reste)} className={`${CHAMP} tabular-nums`} />
        </label>
        <button type="submit" disabled={enCours} className="h-12 rounded-xl bg-action px-4 text-[15px] font-bold text-white hover:bg-action-hover disabled:opacity-60">
          {enCours ? "…" : "Encaisser"}
        </button>
      </div>
      <Erreur texte={etat.erreur} />
    </form>
  );
}