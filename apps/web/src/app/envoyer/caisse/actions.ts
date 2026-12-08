"use server";

import { redirect } from "next/navigation";
import { API_URL, type TicketCaisse } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface EtatCaisse {
  erreur: string | null;
}

type Reponse = { statut: number; corps: unknown };

// Appel de l'API avec la session ; l'expiration renvoie vers la connexion, hors de tout try
async function appeler(chemin: string, corps: unknown): Promise<Reponse> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: "POST",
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
  if (r.statut === 403) return "Seule l'entreprise peut utiliser sa caisse.";
  const message = (r.corps as { message?: string | string[] } | null)?.message;
  const texte = Array.isArray(message) ? message[0] : message;
  if (r.statut === 409 && texte) return `${texte}.`;
  return texte ? `L'opération a été refusée : ${texte}` : "L'opération a été refusée.";
}

function entier(valeur: FormDataEntryValue | null): number | null {
  const texte = String(valeur ?? "").replace(/[\s  ]/g, "");
  if (texte === "") return null;
  return /^\d+$/.test(texte) ? Number(texte) : Number.NaN;
}

function chemin(dossierId: string, suite: string): string {
  return `/dossiers/${encodeURIComponent(dossierId)}/caisse/${suite}`;
}

export async function ouvrirCaisse(_etat: EtatCaisse, donnees: FormData): Promise<EtatCaisse> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const fondInitial = entier(donnees.get("fondInitial"));
  const nom = String(donnees.get("nom") ?? "").trim();
  if (nom.length < 2) {
    return { erreur: "Indiquez le nom de la personne qui ouvre la caisse." };
  }
  if (fondInitial === null || Number.isNaN(fondInitial)) {
    return { erreur: "Indiquez le fond de caisse en FCFA (0 s'il n'y en a pas)." };
  }
  const r = await appeler(chemin(dossierId, "session/ouverture"), { fondInitial, nom });
  if (r.statut !== 201 && r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  redirect("/envoyer/caisse");
}

export async function fermerCaisse(_etat: EtatCaisse, donnees: FormData): Promise<EtatCaisse> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const especesComptees = entier(donnees.get("especesComptees"));
  const nom = String(donnees.get("nom") ?? "").trim();
  if (nom.length < 2) {
    return { erreur: "Indiquez le nom de la personne qui clôture la caisse." };
  }
  if (especesComptees === null || Number.isNaN(especesComptees)) {
    return { erreur: "Indiquez les espèces comptées dans le tiroir, en FCFA." };
  }
  const r = await appeler(chemin(dossierId, "session/cloture"), { especesComptees, nom });
  if (r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  const { especesAttendues, ecart } = r.corps as { especesAttendues: number; ecart: number };
  redirect(
    `/envoyer/caisse?cloture=1&attendu=${especesAttendues}&compte=${especesComptees}&ecart=${ecart}&par=${encodeURIComponent(nom)}`,
  );
}

export async function encaisser(_etat: EtatCaisse, donnees: FormData): Promise<EtatCaisse> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const mode = String(donnees.get("mode") ?? "");
  if (mode !== "ESPECES" && mode !== "MTN_MOMO" && mode !== "ORANGE_MONEY") {
    return { erreur: "Choisissez le mode de paiement." };
  }
  let lignes: { articleId: string; quantite: number; prixUnitaire?: number }[] = [];
  try {
    const brut: unknown = JSON.parse(String(donnees.get("lignes") ?? "[]"));
    if (Array.isArray(brut)) {
      lignes = brut
        .filter(
          (l): l is { articleId: string; quantite: number; prixUnitaire?: number } =>
            typeof l?.articleId === "string" && Number.isInteger(l?.quantite) && l.quantite > 0,
        )
        .map((l) => ({
          articleId: l.articleId,
          quantite: l.quantite,
          prixUnitaire: Number.isInteger(l.prixUnitaire) && (l.prixUnitaire ?? -1) >= 0 ? l.prixUnitaire : undefined,
        }));
    }
  } catch {
    lignes = [];
  }
  if (lignes.length === 0) {
    return { erreur: "Ajoutez au moins un article au ticket." };
  }
  const montantRecu = mode === "ESPECES" ? entier(donnees.get("montantRecu")) : null;
  if (Number.isNaN(montantRecu)) {
    return { erreur: "Le montant reçu s'écrit en FCFA, sans décimales." };
  }
  const r = await appeler(chemin(dossierId, "ventes"), { mode, lignes, montantRecu: montantRecu ?? undefined });
  if (r.statut !== 201 && r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  const { id } = r.corps as TicketCaisse;
  redirect(`/envoyer/caisse?ticket=${encodeURIComponent(id)}`);
}

function aujourdhui(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export async function mouvementCaisse(_etat: EtatCaisse, donnees: FormData): Promise<EtatCaisse> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const nature = String(donnees.get("nature") ?? "");
  const compte = String(donnees.get("compte") ?? "");
  const montant = entier(donnees.get("montant"));
  const libelle = String(donnees.get("libelle") ?? "").trim();
  if (!nature) return { erreur: "Choisissez le type de mouvement." };
  if (nature === "DEPENSE" && !compte) return { erreur: "Choisissez le type de dépense." };
  if (montant === null || Number.isNaN(montant) || montant <= 0) {
    return { erreur: "Indiquez le montant en FCFA, sans décimales." };
  }
  if (libelle.length < 2) return { erreur: "Indiquez le motif, par exemple « Taxi pour livrer un client »." };
  const r = await appeler(chemin(dossierId, "mouvements"), {
    nature,
    compte: nature === "DEPENSE" ? compte : undefined,
    montant,
    libelle,
  });
  if (r.statut !== 201 && r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  redirect("/envoyer/caisse?mouvement=1");
}

// Règlement d'une facture encaissé à la caisse : il passe par le module des factures, qui le comptabilise
export async function encaisserFacture(_etat: EtatCaisse, donnees: FormData): Promise<EtatCaisse> {
  const factureId = String(donnees.get("factureId") ?? "");
  const mode = String(donnees.get("mode") ?? "");
  const montant = entier(donnees.get("montant"));
  if (mode !== "ESPECES" && mode !== "MTN_MOMO" && mode !== "ORANGE_MONEY") {
    return { erreur: "Choisissez le mode de paiement." };
  }
  if (montant === null || Number.isNaN(montant) || montant <= 0) {
    return { erreur: "Indiquez le montant reçu, en FCFA, sans décimales." };
  }
  const r = await appeler(`/facturation/factures/${encodeURIComponent(factureId)}/reglements`, {
    date: aujourdhui(),
    montant,
    mode,
  });
  if (r.statut !== 201 && r.statut !== 200) {
    return { erreur: messageErreur(r) };
  }
  redirect("/envoyer/caisse?facture=1");
}