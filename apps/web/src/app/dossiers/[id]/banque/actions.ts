"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

const texte = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export interface ResultatImportReleve {
  id?: string;
  importees?: number;
  doublons?: number;
  rapprochees?: number;
  erreur?: string;
}

export interface ReleveAImporter {
  compte: string;
  banque?: string;
  nomFichier?: string;
  soldeFinal?: number;
  lignes: { date: string; libelle: string; montant: number }[];
}

// Envoie la demande à l'API ; rend le corps de la réponse, ou le message d'erreur
async function envoyer(methode: string, chemin: string, corps?: unknown): Promise<{ erreur: string | null; lu: unknown }> {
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
  if (!reponse) return { erreur: "Le serveur Marly est injoignable. Réessaie dans un instant.", lu: null };
  const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
  if (reponse.ok) return { erreur: null, lu };
  return {
    erreur: (Array.isArray(lu?.message) ? lu.message[0] : lu?.message) ?? "L'opération a échoué. Réessaie.",
    lu: null,
  };
}

const base = (dossierId: string) => `/dossiers/${encodeURIComponent(dossierId)}/banque`;

export async function importerReleve(dossierId: string, releve: ReleveAImporter): Promise<ResultatImportReleve> {
  const { erreur, lu } = await envoyer("POST", `${base(dossierId)}/releves`, releve);
  if (erreur) return { erreur };
  revalidatePath(`/dossiers/${dossierId}/banque`);
  return lu as ResultatImportReleve;
}

function retour(dossierId: string, releveId: string, erreur: string | null, ok: string, ancre = ""): never {
  revalidatePath(`/dossiers/${dossierId}/banque`);
  const page = `${base(dossierId)}/${encodeURIComponent(releveId)}`;
  redirect(erreur ? `${page}?erreur=${encodeURIComponent(erreur)}` : `${page}?ok=${ok}${ancre}`);
}

function ligne(donnees: FormData) {
  return {
    dossierId: texte(donnees.get("dossierId")),
    releveId: texte(donnees.get("releveId")),
    ligneId: texte(donnees.get("ligneId")),
  };
}

export async function passerLigne(donnees: FormData): Promise<void> {
  const { dossierId, releveId, ligneId } = ligne(donnees);
  const compte = texte(donnees.get("compte")).replace(/\D/g, "");
  const libelle = texte(donnees.get("libelle"));
  const { erreur } = await envoyer("POST", `${base(dossierId)}/lignes/${encodeURIComponent(ligneId)}/passer`, {
    compte,
    ...(libelle ? { libelle } : {}),
  });
  retour(dossierId, releveId, erreur, "passee", "#a-traiter");
}

export async function ignorerLigne(donnees: FormData): Promise<void> {
  const { dossierId, releveId, ligneId } = ligne(donnees);
  const { erreur } = await envoyer("POST", `${base(dossierId)}/lignes/${encodeURIComponent(ligneId)}/ignorer`);
  retour(dossierId, releveId, erreur, "ignoree", "#a-traiter");
}

export async function retablirLigne(donnees: FormData): Promise<void> {
  const { dossierId, releveId, ligneId } = ligne(donnees);
  const { erreur } = await envoyer("POST", `${base(dossierId)}/lignes/${encodeURIComponent(ligneId)}/retablir`);
  retour(dossierId, releveId, erreur, "retablie");
}

export async function relancerRapprochement(donnees: FormData): Promise<void> {
  const { dossierId, releveId } = ligne(donnees);
  const { erreur, lu } = await envoyer("POST", `${base(dossierId)}/releves/${encodeURIComponent(releveId)}/rapprocher`);
  const n = (lu as { rapprochees?: number } | null)?.rapprochees ?? 0;
  retour(dossierId, releveId, erreur, `rapproche-${n}`);
}

export async function supprimerReleve(donnees: FormData): Promise<void> {
  const { dossierId, releveId } = ligne(donnees);
  const { erreur } = await envoyer("DELETE", `${base(dossierId)}/releves/${encodeURIComponent(releveId)}`);
  if (erreur) retour(dossierId, releveId, erreur, "");
  revalidatePath(`/dossiers/${dossierId}/banque`);
  redirect(`${base(dossierId)}?ok=supprime`);
}