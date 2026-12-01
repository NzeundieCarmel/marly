"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface EtatFicheCabinet {
  erreur: string | null;
  enregistree: boolean;
}

const CHAMPS = ["nom", "niu", "rccm", "ville", "adresse", "telephone", "email", "banque", "compte"] as const;

export async function enregistrerFicheCabinet(_etat: EtatFicheCabinet, donnees: FormData): Promise<EtatFicheCabinet> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  const corps = Object.fromEntries(CHAMPS.map((c) => [c, String(donnees.get(c) ?? "")]));
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}/cabinet/fiche`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify(corps),
      cache: "no-store",
    });
  } catch {
    return { erreur: "Le serveur Marly est injoignable. Réessaie dans un instant.", enregistree: false };
  }
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse.ok) {
    const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(lu?.message) ? lu.message[0] : lu?.message;
    return { erreur: message ?? "L'enregistrement a échoué. Réessaie.", enregistree: false };
  }
  revalidatePath("/equipe/cabinet");
  revalidatePath("/honoraires");
  return { erreur: null, enregistree: true };
}