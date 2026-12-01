"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

// Renvoie le corps de la réponse, ou le message d'erreur
async function poster(chemin: string, corps?: unknown): Promise<{ ok: true; donnees: unknown } | { ok: false; erreur: string }> {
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
    return { ok: false, erreur: "Le serveur Marly est injoignable. Réessaie dans un instant." };
  }
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
  if (!reponse.ok) {
    const message = Array.isArray(lu?.message) ? lu.message[0] : lu?.message;
    return { ok: false, erreur: message ?? "L'opération a échoué. Réessaie." };
  }
  return { ok: true, donnees: lu };
}

function avec(chemin: string, cle: string, valeur: string): string {
  return `${chemin}?${cle}=${encodeURIComponent(valeur)}`;
}

export async function facturerPeriode(): Promise<void> {
  const resultat = await poster("/honoraires/facturer");
  revalidatePath("/honoraires");
  if (!resultat.ok) {
    redirect(avec("/honoraires", "erreur", resultat.erreur));
  }
  const creees = (resultat.donnees as { creees?: number } | null)?.creees ?? 0;
  redirect(avec("/honoraires", "creees", String(creees)));
}

function idValide(donnees: FormData): string {
  const id = String(donnees.get("id") ?? "");
  return /^[a-z0-9]{10,40}$/.test(id) ? id : "";
}

export async function encaisserHonoraires(donnees: FormData): Promise<void> {
  const id = idValide(donnees);
  const page = `/honoraires/${id}`;
  const resultat = await poster(`/honoraires/factures/${encodeURIComponent(id)}/reglements`, {
    date: String(donnees.get("date") ?? ""),
    montant: Number(String(donnees.get("montant") ?? "").replace(/\s/g, "")),
    mode: String(donnees.get("mode") ?? ""),
  });
  revalidatePath("/honoraires");
  revalidatePath(page);
  redirect(resultat.ok ? avec(page, "encaisse", "1") : avec(page, "erreur", resultat.erreur));
}

export async function annulerHonoraires(donnees: FormData): Promise<void> {
  const id = idValide(donnees);
  const page = `/honoraires/${id}`;
  const resultat = await poster(`/honoraires/factures/${encodeURIComponent(id)}/annuler`);
  revalidatePath("/honoraires");
  revalidatePath(page);
  redirect(resultat.ok ? avec(page, "annulee", "1") : avec(page, "erreur", resultat.erreur));
}