"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface EtatAttendue {
  erreur: string | null;
  tour: number;
}

async function poster(chemin: string, corps?: unknown): Promise<string | null> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: "POST",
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

export async function ajouterPieceAttendue(
  dossierId: string,
  etat: EtatAttendue,
  donnees: FormData,
): Promise<EtatAttendue> {
  const erreur = await poster(`/dossiers/${encodeURIComponent(dossierId)}/pieces-attendues`, {
    description: String(donnees.get("description") ?? ""),
  });
  if (erreur) {
    return { erreur, tour: etat.tour };
  }
  revalidatePath(`/dossiers/${dossierId}`);
  return { erreur: null, tour: etat.tour + 1 };
}

export async function retirerPieceAttendue(donnees: FormData): Promise<void> {
  const id = String(donnees.get("id") ?? "");
  const dossierId = String(donnees.get("dossierId") ?? "");
  await poster(`/pieces-attendues/${encodeURIComponent(id)}/retirer`);
  revalidatePath(`/dossiers/${dossierId}`);
}