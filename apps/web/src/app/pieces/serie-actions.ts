"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface BilanSerie {
  validees: number;
  refusees: { id: string; raison: string }[];
  erreur?: string;
}

// Un envoi de 100 pièces au plus : l'interface découpe les sélections plus longues
export async function validerSerie(ids: string[]): Promise<BilanSerie> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}/cabinet/pieces/valider`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ids: ids.slice(0, 100) }),
      cache: "no-store",
    });
  } catch {
    return { validees: 0, refusees: [], erreur: "Le serveur Marly est injoignable. Réessaie dans un instant." };
  }
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  const corps = (await reponse.json().catch(() => null)) as (BilanSerie & { message?: string | string[] }) | null;
  if (!reponse.ok || !corps) {
    const message = Array.isArray(corps?.message) ? corps.message[0] : corps?.message;
    return { validees: 0, refusees: [], erreur: message ?? "La validation a échoué. Réessaie." };
  }
  revalidatePath("/pieces");
  revalidatePath("/dossiers");
  return { validees: corps.validees, refusees: corps.refusees };
}