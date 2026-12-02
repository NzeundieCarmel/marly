"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

const entier = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/\D/g, "") || "0");
const decimal = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(",", ".").replace(/[^\d.]/g, "") || "0");
const texte = (v: FormDataEntryValue | null) => String(v ?? "").trim();

// Envoie la demande à l'API ; rend le message d'erreur, ou null si tout va bien
async function envoyer(methode: string, chemin: string, corps?: unknown): Promise<string | null> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: methode,
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      cache: "no-store",
    });
  } catch {
    reponse = null;
  }
  if (reponse?.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse) return "Le serveur Marly est injoignable. Réessaie dans un instant.";
  if (reponse.ok) return null;
  const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
  return (Array.isArray(lu?.message) ? lu.message[0] : lu?.message) ?? "L'opération a échoué. Réessaie.";
}

function retour(dossierId: string, mois: string, erreur: string | null, ok: string): never {
  revalidatePath(`/dossiers/${dossierId}/paie`);
  const page = `/dossiers/${encodeURIComponent(dossierId)}/paie?mois=${encodeURIComponent(mois)}`;
  redirect(erreur ? `${page}&erreur=${encodeURIComponent(erreur)}` : `${page}&ok=${ok}`);
}

function salarie(donnees: FormData) {
  return {
    nom: texte(donnees.get("nom")),
    poste: texte(donnees.get("poste")),
    matricule: texte(donnees.get("matricule")),
    numeroCnps: texte(donnees.get("numeroCnps")),
    dateEmbauche: texte(donnees.get("dateEmbauche")),
    salaireBase: entier(donnees.get("salaireBase")),
  };
}

export async function ajouterSalarie(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const mois = texte(donnees.get("mois"));
  const erreur = await envoyer("POST", `/dossiers/${encodeURIComponent(dossierId)}/paie/salaries`, salarie(donnees));
  retour(dossierId, mois, erreur, "salarie");
}

export async function modifierSalarie(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const mois = texte(donnees.get("mois"));
  const id = texte(donnees.get("salarieId"));
  const erreur = await envoyer(
    "PUT",
    `/dossiers/${encodeURIComponent(dossierId)}/paie/salaries/${encodeURIComponent(id)}`,
    { ...salarie(donnees), actif: donnees.get("actif") === "oui" },
  );
  retour(dossierId, mois, erreur, "modifie");
}

export async function etablirBulletin(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const mois = texte(donnees.get("mois"));
  const erreur = await envoyer("POST", `/dossiers/${encodeURIComponent(dossierId)}/paie/bulletins`, {
    salarieId: texte(donnees.get("salarieId")),
    periode: mois,
    primes: entier(donnees.get("primes")),
    indemnites: entier(donnees.get("indemnites")),
  });
  revalidatePath("/fiscal");
  retour(dossierId, mois, erreur, "bulletin");
}

export async function annulerBulletin(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const mois = texte(donnees.get("mois"));
  const id = texte(donnees.get("bulletinId"));
  const erreur = await envoyer(
    "POST",
    `/dossiers/${encodeURIComponent(dossierId)}/paie/bulletins/${encodeURIComponent(id)}/annuler`,
  );
  revalidatePath("/fiscal");
  retour(dossierId, mois, erreur, "annule");
}

export async function changerParametresPaie(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const mois = texte(donnees.get("mois"));
  const erreur = await envoyer("PATCH", `/dossiers/${encodeURIComponent(dossierId)}/paie/parametres`, {
    tauxPrestationsFamiliales: decimal(donnees.get("tauxPrestationsFamiliales")),
    tauxAccidentsTravail: decimal(donnees.get("tauxAccidentsTravail")),
  });
  retour(dossierId, mois, erreur, "parametres");
}