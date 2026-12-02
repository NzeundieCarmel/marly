"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export async function enregistrerConseil(donnees: FormData): Promise<void> {
  const dossierId = String(donnees.get("dossierId") ?? "");
  const mois = String(donnees.get("mois") ?? "");
  const page = `/dossiers/${encodeURIComponent(dossierId)}/conseil?mois=${encodeURIComponent(mois)}`;
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}/dossiers/${encodeURIComponent(dossierId)}/conseil/${encodeURIComponent(mois)}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        commentaire: String(donnees.get("commentaire") ?? ""),
        publiee: donnees.get("publiee") === "oui",
      }),
      cache: "no-store",
    });
  } catch {
    reponse = null;
  }
  if (reponse?.status === 401) {
    redirect("/connexion?expiree=1");
  }
  let erreur: string | null = null;
  if (!reponse) {
    erreur = "Le serveur Marly est injoignable. Réessaie dans un instant.";
  } else if (!reponse.ok) {
    const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
    erreur = (Array.isArray(lu?.message) ? lu.message[0] : lu?.message) ?? "L'enregistrement a échoué. Réessaie.";
  }
  revalidatePath(`/dossiers/${dossierId}/conseil`);
  redirect(erreur ? `${page}&erreur=${encodeURIComponent(erreur)}` : `${page}&enregistre=1`);
}