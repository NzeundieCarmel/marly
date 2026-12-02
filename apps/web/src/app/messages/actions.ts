"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

// Envoie un message ; rend le message d'erreur, ou null si tout va bien
async function posterMessage(chemin: string, texte: string): Promise<string | null> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ texte }),
      cache: "no-store",
    });
  } catch {
    reponse = null;
  }
  if (reponse?.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse) return "Le serveur Marly est injoignable. Réessayez dans un instant.";
  if (reponse.ok) return null;
  const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
  return (Array.isArray(lu?.message) ? lu.message[0] : lu?.message) ?? "Le message n'est pas parti. Réessayez.";
}

export async function envoyerMessageCabinet(donnees: FormData): Promise<void> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const texte = String(donnees.get("texte") ?? "").trim();
  const page = `/dossiers/${encodeURIComponent(dossierId)}/messages`;
  const erreur = texte
    ? await posterMessage(`/dossiers/${encodeURIComponent(dossierId)}/discussion`, texte)
    : "Écris un message avant d'envoyer.";
  revalidatePath(page);
  revalidatePath("/messages");
  redirect(erreur ? `${page}?erreur=${encodeURIComponent(erreur)}#ecrire` : `${page}#ecrire`);
}

export async function envoyerMessageEntreprise(donnees: FormData): Promise<void> {
  const texte = String(donnees.get("texte") ?? "").trim();
  const page = "/envoyer/messages";
  const erreur = texte ? await posterMessage("/ma-discussion", texte) : "Écrivez un message avant d'envoyer.";
  revalidatePath(page);
  redirect(erreur ? `${page}?erreur=${encodeURIComponent(erreur)}#ecrire` : `${page}#ecrire`);
}