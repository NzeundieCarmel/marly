"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

export interface ValeursDossier {
  raisonSociale: string;
  regime: string;
  niu: string;
  rccm: string;
}

export interface EtatDossier {
  erreur: string | null;
  valeurs?: ValeursDossier;
}

function lireValeurs(donnees: FormData): ValeursDossier {
  return {
    raisonSociale: String(donnees.get("raisonSociale") ?? ""),
    regime: String(donnees.get("regime") ?? ""),
    niu: String(donnees.get("niu") ?? ""),
    rccm: String(donnees.get("rccm") ?? ""),
  };
}

async function enregistrer(
  methode: "POST" | "PATCH",
  chemin: string,
  donnees: FormData,
): Promise<EtatDossier> {
  const valeurs = lireValeurs(donnees);
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }

  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: methode,
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify(valeurs),
      cache: "no-store",
    });
  } catch {
    return { erreur: "Le serveur Marly est injoignable. Réessaie dans un instant.", valeurs };
  }

  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }

  const corps = (await reponse.json().catch(() => null)) as
    | { id?: string; message?: string | string[] }
    | null;
  if (!reponse.ok || !corps?.id) {
    const message = Array.isArray(corps?.message) ? corps.message[0] : corps?.message;
    return { erreur: message ?? "L'enregistrement a échoué. Réessaie.", valeurs };
  }

  redirect(`/dossiers/${corps.id}`);
}

export async function creerDossier(_etat: EtatDossier, donnees: FormData): Promise<EtatDossier> {
  return enregistrer("POST", "/dossiers", donnees);
}

export async function modifierDossier(
  dossierId: string,
  _etat: EtatDossier,
  donnees: FormData,
): Promise<EtatDossier> {
  return enregistrer("PATCH", `/dossiers/${encodeURIComponent(dossierId)}`, donnees);
}

export interface EtatResponsable {
  erreur: string | null;
  ok: boolean;
}

// Collaborateur qui suit le dossier : vide = personne
export async function changerResponsable(
  dossierId: string,
  _etat: EtatResponsable,
  donnees: FormData,
): Promise<EtatResponsable> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  const responsableId = String(donnees.get("responsableId") ?? "") || null;
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}/dossiers/${encodeURIComponent(dossierId)}/responsable`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ responsableId }),
      cache: "no-store",
    });
  } catch {
    return { erreur: "Le serveur Marly est injoignable. Réessaie dans un instant.", ok: false };
  }
  if (reponse.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse.ok) {
    const corps = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(corps?.message) ? corps.message[0] : corps?.message;
    return { erreur: message ?? "L'enregistrement a échoué. Réessaie.", ok: false };
  }
  revalidatePath("/dossiers");
  return { erreur: null, ok: true };
}