"use server";

import { redirect } from "next/navigation";
import { API_URL, type FicheArticle } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface EtatFormulaire {
  erreur: string | null;
  // Formulaire d'article : la saisie est gardée en cas d'erreur, et le formulaire repart vide après chaque article
  valeurs?: Record<string, string>;
  champ?: "reference" | null;
  succes?: { id: string; nom: string; reference: string } | null;
  tour?: number;
}

// PAR002 -> PAR003, CIM-9 -> CIM-10 ; sans chiffre final : CIM -> CIM-2
function referenceSuivante(reference: string): string {
  const m = /^(.*?)(\d+)$/.exec(reference);
  const suite = m ? `${m[1]}${String(Number(m[2]) + 1).padStart(m[2].length, "0")}` : `${reference}-2`;
  return suite.slice(0, 30);
}

const CHAMPS_ARTICLE = ["nom", "reference", "unite", "categorie", "prixVente", "tauxTva", "quantiteInitiale", "coutInitial", "seuilAlerte"];

type Reponse = { statut: number; corps: unknown };

// Appel de l'API avec la session ; l'expiration renvoie vers la connexion, hors de tout try
async function appeler(methode: "POST" | "PATCH", chemin: string, corps: unknown): Promise<Reponse> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: methode,
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify(corps),
      cache: "no-store",
    });
  } catch {
    reponse = null;
  }
  if (reponse?.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse) {
    return { statut: 0, corps: null };
  }
  return { statut: reponse.status, corps: await reponse.json().catch(() => null) };
}

function messageErreur(r: Reponse): string {
  if (r.statut === 0) return "Marly est injoignable pour le moment. Réessayez dans un instant.";
  if (r.statut === 403) return "Seule l'entreprise peut modifier son stock.";
  if (r.statut === 409) {
    const m = (r.corps as { message?: string } | null)?.message ?? "";
    return m.startsWith("Stock insuffisant") ? m.replace("disponible(s)", "disponible(s) seulement.") : "Cette référence est déjà utilisée par un autre article.";
  }
  const message = (r.corps as { message?: string | string[] } | null)?.message;
  const texte = Array.isArray(message) ? message[0] : message;
  return texte ? `L'opération a été refusée : ${texte}` : "L'opération a été refusée.";
}

// Un nombre entier saisi avec ou sans espaces ; null si vide, NaN si invalide
function entier(valeur: FormDataEntryValue | null): number | null {
  const texte = String(valeur ?? "").replace(/[\s  ]/g, "");
  if (texte === "") return null;
  return /^\d+$/.test(texte) ? Number(texte) : Number.NaN;
}

function chemin(dossierId: string, suite: string): string {
  return `/dossiers/${encodeURIComponent(dossierId)}/stock/${suite}`;
}

export async function creerArticle(etatPrecedent: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const valeurs: Record<string, string> = {};
  for (const champ of CHAMPS_ARTICLE) valeurs[champ] = String(donnees.get(champ) ?? "");
  valeurs.suiviStock = donnees.get("suiviStock") === "on" ? "on" : "";
  const tour = etatPrecedent.tour ?? 0;
  // Toute erreur rend la saisie telle quelle : rien n'est effacé
  const refus = (erreur: string, champ: "reference" | null = null): EtatFormulaire => ({ erreur, champ, valeurs, succes: null, tour });

  const nom = valeurs.nom.trim();
  const reference = valeurs.reference.trim().toUpperCase();
  const prixVente = entier(valeurs.prixVente);
  const seuilAlerte = entier(valeurs.seuilAlerte);
  const suiviStock = valeurs.suiviStock === "on";
  const quantiteInitiale = entier(valeurs.quantiteInitiale);
  const coutInitial = entier(valeurs.coutInitial);

  if (nom.length < 2) return refus("Indiquez le nom de l'article.");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,29}$/.test(reference)) {
    return refus("La référence ne peut contenir que des lettres, des chiffres, des points et des tirets.", "reference");
  }
  if (prixVente === null || Number.isNaN(prixVente)) return refus("Indiquez le prix de vente en FCFA, sans décimales.");
  if (Number.isNaN(seuilAlerte) || Number.isNaN(quantiteInitiale) || Number.isNaN(coutInitial)) {
    return refus("Les quantités et les coûts s'écrivent en nombres entiers.");
  }
  if (suiviStock && quantiteInitiale && coutInitial === null) {
    return refus("Indiquez le coût d'achat unitaire du stock de départ.");
  }

  const r = await appeler("POST", chemin(dossierId, "articles"), {
    nom,
    reference,
    categorie: valeurs.categorie.trim() || undefined,
    unite: valeurs.unite || "unité",
    prixVente,
    tauxTva: valeurs.tauxTva === "0" ? 0 : 1925,
    suiviStock,
    seuilAlerte: seuilAlerte ?? 0,
    quantiteInitiale: suiviStock ? (quantiteInitiale ?? 0) : 0,
    coutInitial: coutInitial ?? undefined,
  });
  if (r.statut === 409) {
    return refus(`La référence ${reference} est déjà utilisée. Essayez par exemple ${referenceSuivante(reference)}.`, "reference");
  }
  if (r.statut !== 201 && r.statut !== 200) {
    return refus(messageErreur(r));
  }
  const { id } = r.corps as FicheArticle;
  if (donnees.get("suite") === "fermer") {
    redirect(`/envoyer/stock/${encodeURIComponent(id)}?ok=cree`);
  }
  // Article suivant : formulaire vide, mêmes unité, TVA et catégorie, référence suivante proposée
  return {
    erreur: null,
    champ: null,
    succes: { id, nom, reference },
    valeurs: {
      reference: referenceSuivante(reference),
      unite: valeurs.unite,
      tauxTva: valeurs.tauxTva,
      categorie: valeurs.categorie,
      suiviStock: valeurs.suiviStock,
    },
    tour: tour + 1,
  };
}

export async function mouvementStock(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const articleId = String(donnees.get("articleId") ?? "");
  const type = donnees.get("type") === "SORTIE" ? "SORTIE" : "ENTREE";
  const quantite = entier(donnees.get("quantite"));
  const coutUnitaire = entier(donnees.get("coutUnitaire"));
  if (!quantite) return { erreur: "Indiquez une quantité supérieure à zéro." };
  if (type === "ENTREE" && (coutUnitaire === null || Number.isNaN(coutUnitaire))) {
    return { erreur: "Indiquez le coût d'achat unitaire, en FCFA." };
  }
  const r = await appeler("POST", chemin(dossierId, `articles/${encodeURIComponent(articleId)}/mouvements`), {
    type,
    quantite,
    coutUnitaire: type === "ENTREE" ? coutUnitaire : undefined,
    motif: String(donnees.get("motif") ?? "").trim().slice(0, 120) || undefined,
  });
  if (r.statut !== 201 && r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  redirect(`/envoyer/stock/${encodeURIComponent(articleId)}?ok=${type === "ENTREE" ? "entree" : "sortie"}`);
}

export async function inventaireStock(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const articleId = String(donnees.get("articleId") ?? "");
  const quantiteReelle = entier(donnees.get("quantiteReelle"));
  if (quantiteReelle === null || Number.isNaN(quantiteReelle)) {
    return { erreur: "Indiquez la quantité comptée dans la boutique." };
  }
  const r = await appeler("POST", chemin(dossierId, `articles/${encodeURIComponent(articleId)}/inventaire`), {
    quantiteReelle,
  });
  if (r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  redirect(`/envoyer/stock/${encodeURIComponent(articleId)}?ok=inventaire`);
}

export async function modifierArticle(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const articleId = String(donnees.get("articleId") ?? "");
  const prixVente = entier(donnees.get("prixVente"));
  const seuilAlerte = entier(donnees.get("seuilAlerte"));
  if (prixVente === null || Number.isNaN(prixVente)) return { erreur: "Indiquez le prix de vente en FCFA." };
  if (Number.isNaN(seuilAlerte)) return { erreur: "Le seuil d'alerte s'écrit en nombre entier." };
  const r = await appeler("PATCH", chemin(dossierId, `articles/${encodeURIComponent(articleId)}`), {
    prixVente,
    seuilAlerte: seuilAlerte ?? 0,
  });
  if (r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  redirect(`/envoyer/stock/${encodeURIComponent(articleId)}?ok=modifie`);
}

// Import par lots de 100 articles : une référence déjà présente est ignorée par l'API, jamais écrasée
export async function importerLot(
  dossierId: string,
  articles: unknown[],
): Promise<{ crees: number; ignores: { reference: string; raison: string }[]; erreur?: string }> {
  const r = await appeler("POST", chemin(dossierId, "articles/import"), { articles });
  if (r.statut !== 200 && r.statut !== 201) {
    return { crees: 0, ignores: [], erreur: messageErreur(r) };
  }
  return r.corps as { crees: number; ignores: { reference: string; raison: string }[] };
}