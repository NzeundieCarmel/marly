"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

const texte = (v: FormDataEntryValue | null) => String(v ?? "").trim();

// Envoie la demande à l'API ; rend le corps de la réponse, ou le message d'erreur
async function envoyer(chemin: string, corps: unknown): Promise<{ erreur: string | null; lu: unknown }> {
  const jeton = await lireJeton();
  if (!jeton) {
    redirect("/connexion");
  }
  let reponse: Response | null = null;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify(corps),
      cache: "no-store",
    });
  } catch {
    reponse = null;
  }
  if (reponse?.status === 401) {
    redirect("/connexion?expiree=1");
  }
  if (!reponse) return { erreur: "Le serveur Marly est injoignable. Réessaie dans un instant.", lu: null };
  const lu = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
  if (reponse.ok) return { erreur: null, lu };
  return {
    erreur: (Array.isArray(lu?.message) ? lu.message[0] : lu?.message) ?? "L'opération a échoué. Réessaie.",
    lu: null,
  };
}

function retour(dossierId: string, compte: string, erreur: string | null, ok: string): never {
  revalidatePath(`/dossiers/${dossierId}/lettrage`);
  const page = `/dossiers/${encodeURIComponent(dossierId)}/lettrage?compte=${encodeURIComponent(compte)}`;
  redirect(erreur ? `${page}&erreur=${encodeURIComponent(erreur)}` : `${page}&ok=${encodeURIComponent(ok)}`);
}

export async function lettrerSelection(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const compte = texte(donnees.get("compte"));
  const mouvementIds = donnees.getAll("m").map((v) => String(v));
  const { erreur, lu } = await envoyer(`/dossiers/${encodeURIComponent(dossierId)}/lettrage/lettrer`, { mouvementIds });
  retour(dossierId, compte, erreur, `lettre-${(lu as { lettre?: string } | null)?.lettre ?? ""}`);
}

export async function delettrer(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const compte = texte(donnees.get("compte"));
  const lettre = texte(donnees.get("lettre"));
  const { erreur } = await envoyer(`/dossiers/${encodeURIComponent(dossierId)}/lettrage/delettrer`, { compte, lettre });
  retour(dossierId, compte, erreur, `delettre-${lettre}`);
}

export async function lettrerAuto(donnees: FormData): Promise<void> {
  const dossierId = texte(donnees.get("dossierId"));
  const compte = texte(donnees.get("compte"));
  const tous = donnees.get("portee") === "tous";
  const { erreur, lu } = await envoyer(
    `/dossiers/${encodeURIComponent(dossierId)}/lettrage/auto`,
    tous ? {} : { compte },
  );
  const r = lu as { lettrages?: number; lignes?: number } | null;
  retour(dossierId, compte, erreur, `auto-${r?.lettrages ?? 0}-${r?.lignes ?? 0}`);
}