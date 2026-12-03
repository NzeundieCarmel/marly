"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export async function changerCoutHoraire(donnees: FormData): Promise<void> {
  const annee = String(donnees.get("annee") ?? "");
  const coutHoraire = Number(String(donnees.get("coutHoraire") ?? "").replace(/\D/g, "") || "0");
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}/rentabilite/cout-horaire`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ coutHoraire }),
      cache: "no-store",
    });
  } catch {
    reponse = null;
  }
  if (reponse?.status === 401) {
    redirect("/connexion?expiree=1");
  }
  const page = `/honoraires/rentabilite?annee=${encodeURIComponent(annee)}`;
  if (!reponse || !reponse.ok) {
    const lu = reponse ? ((await reponse.json().catch(() => null)) as { message?: string | string[] } | null) : null;
    const message =
      (Array.isArray(lu?.message) ? lu.message[0] : lu?.message) ?? "Le serveur Marly est injoignable. Réessaie dans un instant.";
    redirect(`${page}&erreur=${encodeURIComponent(message)}`);
  }
  revalidatePath("/honoraires/rentabilite");
  redirect(`${page}&ok=cout`);
}