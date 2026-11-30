"use client";

import { useActionState, useState, useTransition } from "react";
import type { Regime } from "@/lib/api";
import { formatMontant } from "@/lib/format";
import { UNITES } from "../affichage";
import { annulerAchat, creerArticleDepuisAchat, enregistrerAchat, type EtatAchat } from "./actions";
import { PAIEMENTS } from "./libelles";

const INITIAL: EtatAchat = { erreur: null };
const CHAMP = "h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-[16px] text-ink";
const ETIQUETTE = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";
const BOUTON =
  "flex h-[52px] w-full items-center justify-center rounded-xl bg-action text-base font-bold text-white hover:bg-action-hover disabled:opacity-60";
const SECONDAIRE =
  "flex h-12 w-full items-center justify-center rounded-xl border border-line-strong bg-surface text-[15px] font-medium text-ink hover:bg-survol";

function Erreur({ texte }: { texte: string | null }) {
  if (!texte) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-ink">
      {texte}
    </p>
  );
}

export interface ArticleAchat {
  id: string;
  reference: string;
  nom: string;
  unite: string;
  coutMoyen: number;
  quantite: number;
}

interface Creation {
  reference: string;
  nom: string;
  unite: string;
  prixVente: string;
  tauxTva: "1925" | "0";
  erreur: string | null;
}

interface LigneSaisie {
  cle: number;
  articleId: string;
  saisie: string;
  quantite: string;
  cout: string;
  creation: Creation | null;
}

const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,29}$/;
const MAX_LIGNES = 50;

function entier(texte: string): number {
  const t = texte.replace(/[\s  ]/g, "");
  return /^\d+$/.test(t) ? Number(t) : Number.NaN;
}

function nouvelleLigne(cle: number): LigneSaisie {
  return { cle, articleId: "", saisie: "", quantite: "", cout: "", creation: null };
}

// Une saisie désigne un article par sa référence exacte, ou par son nom exact (majuscules indifférentes)
function trouver(articles: ArticleAchat[], saisie: string): ArticleAchat | undefined {
  const t = saisie.trim().toUpperCase();
  if (!t) return undefined;
  return articles.find((a) => a.reference.toUpperCase() === t) ?? articles.find((a) => a.nom.toUpperCase() === t);
}

function focaliser(id: string) {
  setTimeout(() => document.getElementById(id)?.focus(), 0);
}

export function FormulaireAchat({
  dossierId,
  articles: articlesInitiaux,
  fournisseurs,
  regime,
  tauxTva,
  aujourdhui,
}: {
  dossierId: string;
  articles: ArticleAchat[];
  fournisseurs: string[];
  regime: Regime;
  tauxTva: number;
  aujourdhui: string;
}) {
  const [etat, action, enCours] = useActionState(enregistrerAchat, INITIAL);
  const [avecTva, setAvecTva] = useState(regime === "REEL");
  const [compteur, setCompteur] = useState(1);
  // Les articles créés pendant la saisie rejoignent la liste sans recharger la page
  const [articles, setArticles] = useState<ArticleAchat[]>(articlesInitiaux);
  const [lignes, setLignes] = useState<LigneSaisie[]>([nouvelleLigne(0)]);
  const [creationEnCours, demarrerCreation] = useTransition();
  const parId = new Map(articles.map((a) => [a.id, a]));

  const envoi = lignes
    .filter((l) => l.articleId)
    .map((l) => ({ articleId: l.articleId, quantite: entier(l.quantite), coutUnitaire: entier(l.cout) }));
  const totalHt = envoi.reduce((s, l) => s + (Number.isFinite(l.quantite * l.coutUnitaire) ? l.quantite * l.coutUnitaire : 0), 0);
  const tva = regime === "REEL" && avecTva ? Math.round((totalHt * tauxTva) / 100) : 0;

  function modifier(cle: number, maj: (l: LigneSaisie) => LigneSaisie) {
    setLignes((liste) => liste.map((l) => (l.cle === cle ? maj(l) : l)));
  }

  function saisir(cle: number, valeur: string) {
    const a = trouver(articles, valeur);
    modifier(cle, (l) => ({
      ...l,
      saisie: valeur,
      articleId: a?.id ?? "",
      cout: a && !l.cout && a.coutMoyen > 0 ? String(a.coutMoyen) : l.cout,
      creation: a ? null : l.creation,
    }));
  }

  function ouvrirCreation(l: LigneSaisie) {
    const texte = l.saisie.trim();
    const estReference = REFERENCE.test(texte) && !texte.includes(" ");
    modifier(l.cle, (x) => ({
      ...x,
      creation: {
        reference: estReference ? texte.toUpperCase() : "",
        nom: estReference ? "" : texte,
        unite: "unité",
        prixVente: "",
        tauxTva: "1925",
        erreur: null,
      },
    }));
    focaliser(estReference ? `creation-nom-${l.cle}` : `creation-reference-${l.cle}`);
  }

  // Entrée dans le champ article : on passe à la quantité, ou on propose de créer l'article
  function valider(l: LigneSaisie) {
    if (!l.saisie.trim()) return;
    if (l.articleId) focaliser(`quantite-${l.cle}`);
    else if (!l.creation) ouvrirCreation(l);
  }

  function creer(l: LigneSaisie) {
    const c = l.creation;
    if (!c) return;
    const prixVente = entier(c.prixVente);
    const erreur =
      c.nom.trim().length < 2
        ? "Indiquez le nom de l'article."
        : !REFERENCE.test(c.reference.trim())
          ? "La référence ne peut contenir que des lettres, des chiffres, des points et des tirets."
          : Number.isNaN(prixVente)
            ? "Indiquez le prix de vente en FCFA, sans décimales."
            : null;
    if (erreur) {
      modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, erreur } }));
      return;
    }
    demarrerCreation(async () => {
      const r = await creerArticleDepuisAchat({
        dossierId,
        reference: c.reference.trim().toUpperCase(),
        nom: c.nom.trim(),
        unite: c.unite,
        prixVente,
        tauxTva: c.tauxTva === "0" ? 0 : 1925,
      });
      if (!r.article) {
        const message = r.erreur ?? "L'article n'a pas pu être créé.";
        modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, erreur: message } }));
        return;
      }
      const article = r.article;
      setArticles((liste) => [...liste, article].sort((a, b) => a.nom.localeCompare(b.nom)));
      modifier(l.cle, (x) => ({ ...x, articleId: article.id, saisie: article.reference, creation: null }));
      focaliser(`quantite-${l.cle}`);
    });
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="dossierId" value={dossierId} />
      <input type="hidden" name="lignes" value={JSON.stringify(envoi)} />
      <datalist id="articles-achat">
        {articles.map((a) => (
          <option key={a.id} value={a.reference}>
            {a.nom} · {formatMontant(a.quantite)} {a.unite} en stock
          </option>
        ))}
      </datalist>

      <section className="flex flex-col gap-3.5 rounded-2xl border border-line bg-surface p-4">
        <label className={ETIQUETTE}>
          Fournisseur
          <input name="fournisseur" required minLength={2} maxLength={120} list="fournisseurs" placeholder="Par exemple : CIMENCO" className={CHAMP} />
          <datalist id="fournisseurs">
            {fournisseurs.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={ETIQUETTE}>
            Date de l&apos;achat
            <input type="date" name="date" required defaultValue={aujourdhui} max={aujourdhui} className={CHAMP} />
          </label>
          <label className={ETIQUETTE}>
            N° de sa facture (facultatif)
            <input name="referenceFournisseur" maxLength={60} placeholder="F-118" className={CHAMP} />
          </label>
        </div>
        <label className={ETIQUETTE}>
          Paiement
          <select name="paiement" defaultValue="A_CREDIT" className={CHAMP}>
            {PAIEMENTS.map((p) => (
              <option key={p.valeur} value={p.valeur}>{p.libelle}</option>
            ))}
          </select>
        </label>
        {regime === "REEL" && (
          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 text-[15px] text-ink">
            <input type="checkbox" name="avecTva" checked={avecTva} onChange={(e) => setAvecTva(e.target.checked)} className="h-5 w-5" />
            La facture du fournisseur porte de la TVA
          </label>
        )}
      </section>

      {lignes.map((l, i) => {
        const a = parId.get(l.articleId);
        const q = entier(l.quantite);
        const c = entier(l.cout);
        const doublon = l.articleId !== "" && lignes.some((x) => x.cle !== l.cle && x.articleId === l.articleId);
        const inconnu = l.saisie.trim() !== "" && !l.articleId;
        return (
          <fieldset key={l.cle} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
            <legend className="sr-only">Article {i + 1}</legend>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-heading">Article {i + 1}</span>
              {lignes.length > 1 && (
                <button type="button" onClick={() => setLignes((liste) => liste.filter((x) => x.cle !== l.cle))} className="h-10 px-2 text-sm font-medium text-danger-ink underline">
                  Retirer
                </button>
              )}
            </div>
            <label className={ETIQUETTE}>
              Référence ou nom de l&apos;article
              <input
                id={`article-${l.cle}`}
                value={l.saisie}
                list="articles-achat"
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="Par exemple : RIZ-25"
                onChange={(e) => saisir(l.cle, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    valider(l);
                  }
                }}
                className={CHAMP}
              />
            </label>
            {a && (
              <p className={`text-sm ${doublon ? "text-danger-ink" : "text-success-ink"}`}>
                {doublon ? `${a.nom} est déjà dans cet achat : regroupez les quantités sur une seule ligne.` : `✓ ${a.nom} · ${formatMontant(a.quantite)} ${a.unite} en stock`}
              </p>
            )}
            {inconnu && !l.creation && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-warning-bg p-3 text-sm text-warning-ink">
                <span>Aucun article « {l.saisie.trim()} » dans votre stock.</span>
                <button type="button" onClick={() => ouvrirCreation(l)} className="h-10 rounded-lg bg-action px-3 font-bold text-white hover:bg-action-hover">
                  Créer cet article
                </button>
              </div>
            )}
            {l.creation && (
              <section aria-label="Nouvel article" className="flex flex-col gap-3 rounded-xl border border-action p-3">
                <p className="text-sm font-bold text-heading">Nouvel article</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className={ETIQUETTE}>
                    Référence
                    <input
                      id={`creation-reference-${l.cle}`}
                      value={l.creation.reference}
                      maxLength={30}
                      onChange={(e) => modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, reference: e.target.value.toUpperCase(), erreur: null } }))}
                      className={`${CHAMP} uppercase`}
                    />
                  </label>
                  <label className={ETIQUETTE}>
                    Vendu à l&apos;unité de
                    <select
                      value={l.creation.unite}
                      onChange={(e) => modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, unite: e.target.value } }))}
                      className={CHAMP}
                    >
                      {UNITES.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className={ETIQUETTE}>
                  Nom de l&apos;article
                  <input
                    id={`creation-nom-${l.cle}`}
                    value={l.creation.nom}
                    maxLength={80}
                    placeholder="Par exemple : Riz parfumé 25 kg"
                    onChange={(e) => modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, nom: e.target.value, erreur: null } }))}
                    className={CHAMP}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className={ETIQUETTE}>
                    Prix de vente TTC
                    <input
                      inputMode="numeric"
                      value={l.creation.prixVente}
                      placeholder="FCFA"
                      onChange={(e) => modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, prixVente: e.target.value, erreur: null } }))}
                      className={`${CHAMP} tabular-nums`}
                    />
                  </label>
                  <label className={ETIQUETTE}>
                    TVA sur la vente
                    <select
                      value={l.creation.tauxTva}
                      onChange={(e) => modifier(l.cle, (x) => ({ ...x, creation: x.creation && { ...x.creation, tauxTva: e.target.value === "0" ? "0" : "1925" } }))}
                      className={CHAMP}
                    >
                      <option value="1925">19,25 %</option>
                      <option value="0">Sans TVA</option>
                    </select>
                  </label>
                </div>
                <Erreur texte={l.creation.erreur} />
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => modifier(l.cle, (x) => ({ ...x, creation: null }))} className={SECONDAIRE}>
                    Annuler
                  </button>
                  <button type="button" disabled={creationEnCours} onClick={() => creer(l)} className="flex h-12 w-full items-center justify-center rounded-xl bg-action text-[15px] font-bold text-white hover:bg-action-hover disabled:opacity-60">
                    {creationEnCours ? "Création…" : "Créer et ajouter"}
                  </button>
                </div>
              </section>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className={ETIQUETTE}>
                Quantité{a ? ` (${a.unite})` : ""}
                <input
                  id={`quantite-${l.cle}`}
                  inputMode="numeric"
                  value={l.quantite}
                  onChange={(e) => modifier(l.cle, (x) => ({ ...x, quantite: e.target.value }))}
                  placeholder="0"
                  className={`${CHAMP} tabular-nums`}
                />
              </label>
              <label className={ETIQUETTE}>
                {regime === "REEL" && avecTva ? "Coût unitaire HT" : "Coût unitaire"}
                <input inputMode="numeric" value={l.cout} onChange={(e) => modifier(l.cle, (x) => ({ ...x, cout: e.target.value }))} placeholder="FCFA" className={`${CHAMP} tabular-nums`} />
              </label>
            </div>
            {Number.isFinite(q * c) && q > 0 && (
              <p className="flex justify-between text-sm">
                <span className="text-muted">Total</span>
                <strong className="tabular-nums">{formatMontant(q * c)} FCFA</strong>
              </p>
            )}
          </fieldset>
        );
      })}

      {lignes.length < MAX_LIGNES && (
        <button
          type="button"
          onClick={() => {
            const cle = compteur;
            setLignes((liste) => [...liste, nouvelleLigne(cle)]);
            setCompteur((n) => n + 1);
            focaliser(`article-${cle}`);
          }}
          className="h-11 rounded-xl border border-dashed border-line-strong text-[15px] font-medium text-ink hover:bg-survol"
        >
          Ajouter un article
        </button>
      )}

      <section aria-label="Totaux" className="flex flex-col gap-2 rounded-2xl bg-sunken p-4 text-sm">
        <div className="flex justify-between">
          <span>{tva > 0 ? "Total HT" : "Total"}</span>
          <span className="tabular-nums">{formatMontant(totalHt)} FCFA</span>
        </div>
        {tva > 0 && (
          <div className="flex justify-between">
            <span>TVA récupérable</span>
            <span className="tabular-nums">{formatMontant(tva)} FCFA</span>
          </div>
        )}
        <div className="flex justify-between text-base font-bold text-heading">
          <span>Total à payer</span>
          <span className="tabular-nums">{formatMontant(totalHt + tva)} FCFA</span>
        </div>
      </section>

      <Erreur texte={etat.erreur} />
      <button
        type="submit"
        disabled={enCours || envoi.length === 0 || lignes.some((l) => l.creation !== null) || new Set(envoi.map((l) => l.articleId)).size !== envoi.length}
        className={BOUTON}
      >
        {enCours ? "Enregistrement…" : "Enregistrer l'achat et entrer en stock"}
      </button>
    </form>
  );
}

export function AnnulerAchat({ dossierId, id }: { dossierId: string; id: string }) {
  const [confirmer, setConfirmer] = useState(false);
  const [etat, action, enCours] = useActionState(annulerAchat, INITIAL);
  return (
    <section aria-label="Annuler l'achat" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <Erreur texte={etat.erreur} />
      {!confirmer ? (
        <button type="button" onClick={() => setConfirmer(true)} className={SECONDAIRE}>
          Annuler cet achat
        </button>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl bg-warning-bg p-3 text-warning-ink">
          <p className="text-sm leading-5">
            Les articles de cet achat ressortiront du stock et l&apos;écriture sera contre-passée. Cette opération est définitive.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirmer(false)} className={SECONDAIRE}>Revenir</button>
            <form action={action}>
              <input type="hidden" name="dossierId" value={dossierId} />
              <input type="hidden" name="id" value={id} />
              <button type="submit" disabled={enCours} className={BOUTON}>
                {enCours ? "Annulation…" : "Confirmer"}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}