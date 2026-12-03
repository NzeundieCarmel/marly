"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";
import { lireDuree } from "@/lib/duree";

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
  revalidatePath(`/dossiers/${dossierId}/temps`);
  revalidatePath("/honoraires/rentabilite");
  const page = `/dossiers/${encodeURIComponent(dossierId)}/temps?mois=${encodeURIComponent(mois)}`;
  redirect(erreur ? `${page}&erreur=${encodeURIComponent(erreur)}` : `${page}&ok=${ok}`);
}

export async function ajouterTemps(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const date = texte(donnees.get("date"));
  const minutes = lireDuree(texte(donnees.get("duree")));
  const mois = date.slice(0, 7) || texte(donnees.get("mois"));
  if (Number.isNaN(minutes)) {
    retour(dossierId, mois, "Durée illisible : écris par exemple 1h30, 45 min ou 2", "");
  }
  const note = texte(donnees.get("note"));
  const erreur = await envoyer("POST", `/dossiers/${encodeURIComponent(dossierId)}/temps`, {
    date,
    minutes,
    tache: texte(donnees.get("tache")),
    ...(note ? { note } : {}),
  });
  retour(dossierId, mois, erreur, "ajoute");
}

export async function supprimerTemps(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const mois = texte(donnees.get("mois"));
  const id = texte(donnees.get("tempsId"));
  const erreur = await envoyer("DELETE", `/dossiers/${encodeURIComponent(dossierId)}/temps/${encodeURIComponent(id)}`);
  retour(dossierId, mois, erreur, "retire");
}