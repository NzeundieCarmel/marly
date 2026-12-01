"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

// Retour sur la page du calendrier, jamais ailleurs
function retourSur(donnees: FormData): string {
  const retour = String(donnees.get("retour") ?? "");
  return retour.startsWith("/fiscal") ? retour : "/fiscal";
}

function avecErreur(retour: string, message: string): string {
  const adresse = new URL(retour, "http://marly.local");
  adresse.searchParams.set("erreur", message);
  return `${adresse.pathname}${adresse.search}#detail`;
}

// Renvoie le message d'erreur, ou null si tout s'est bien passé
async function appeler(methode: "POST" | "PATCH" | "DELETE", chemin: string, corps?: unknown): Promise<string | null> {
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

function terminer(retour: string, erreur: string | null): never {
  revalidatePath("/fiscal");
  redirect(erreur ? avecErreur(retour, erreur) : `${retour}#detail`);
}

export async function marquerDeclaree(donnees: FormData) {
  const retour = retourSur(donnees);
  const montant = String(donnees.get("montant") ?? "").replace(/\s/g, "");
  const erreur = await appeler("POST", "/fiscal/declarations", {
    dossierId: String(donnees.get("dossierId") ?? ""),
    type: String(donnees.get("type") ?? ""),
    periode: String(donnees.get("periode") ?? ""),
    montant: montant === "" ? undefined : Number(montant),
  });
  terminer(retour, erreur);
}

export async function annulerDeclaration(donnees: FormData) {
  const retour = retourSur(donnees);
  const id = String(donnees.get("declarationId") ?? "");
  const erreur = await appeler("DELETE", `/fiscal/declarations/${encodeURIComponent(id)}`);
  terminer(retour, erreur);
}

export async function changerParametres(donnees: FormData) {
  const retour = retourSur(donnees);
  const dossierId = String(donnees.get("dossierId") ?? "");
  const taux = String(donnees.get("tauxAcompte") ?? "").replace(",", ".").trim();
  const erreur = await appeler("PATCH", `/fiscal/dossiers/${encodeURIComponent(dossierId)}`, {
    centreImpots: String(donnees.get("centreImpots") ?? "") || undefined,
    tauxAcompte: taux === "" ? undefined : Number(taux),
  });
  terminer(retour, erreur);
}