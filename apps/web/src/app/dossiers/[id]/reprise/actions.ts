"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface ResultatReprise {
  numero?: number;
  comptes?: number;
  comptesCrees?: number;
  erreur?: string;
}

export async function reprendreBalance(
  dossierId: string,
  date: string,
  lignes: { compte: string; intitule: string; debit: number; credit: number }[],
): Promise<ResultatReprise> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}/dossiers/${encodeURIComponent(dossierId)}/comptabilite/reprise`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ date, lignes }),
      cache: "no-store",
    });
  } catch {
    return { erreur: "Le serveur Marly est injoignable. Réessaie dans un instant." };
  }
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  const corps = (await reponse.json().catch(() => null)) as (ResultatReprise & { message?: string | string[] }) | null;
  if (!reponse.ok || !corps) {
    const message = Array.isArray(corps?.message) ? corps.message[0] : corps?.message;
    return { erreur: message ?? "La reprise a échoué. Réessaie." };
  }
  revalidatePath(`/dossiers/${dossierId}`);
  return { numero: corps.numero, comptes: corps.comptes, comptesCrees: corps.comptesCrees };
}