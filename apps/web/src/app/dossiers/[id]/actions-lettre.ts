"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface EtatLettre {
  erreur: string | null;
  enregistree: boolean;
}

async function appeler(methode: "PUT" | "POST", chemin: string, corps?: unknown): Promise<string | null> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: methode,
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      cache: "no-store",
    });
  } catch {
    return "Le serveur Marly est injoignable. Réessaie dans un instant.";
  }
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse.ok) {
    const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(lu?.message) ? lu.message[0] : lu?.message;
    return message ?? "L'enregistrement a échoué. Réessaie.";
  }
  return null;
}

export async function enregistrerLettre(dossierId: string, _etat: EtatLettre, donnees: FormData): Promise<EtatLettre> {
  const erreur = await appeler("PUT", `/dossiers/${encodeURIComponent(dossierId)}/lettre-mission`, {
    montantHt: Number(String(donnees.get("montantHt") ?? "").replace(/\s/g, "")),
    periodicite: String(donnees.get("periodicite") ?? ""),
    avecTva: donnees.get("avecTva") === "on",
    missions: String(donnees.get("missions") ?? ""),
    dateDebut: String(donnees.get("dateDebut") ?? ""),
  });
  if (erreur) {
    return { erreur, enregistree: false };
  }
  revalidatePath(`/dossiers/${dossierId}`);
  revalidatePath("/honoraires");
  return { erreur: null, enregistree: true };
}

export async function arreterLettre(donnees: FormData): Promise<void> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  await appeler("POST", `/dossiers/${encodeURIComponent(dossierId)}/lettre-mission/arreter`);
  revalidatePath(`/dossiers/${dossierId}`);
  revalidatePath("/honoraires");
}