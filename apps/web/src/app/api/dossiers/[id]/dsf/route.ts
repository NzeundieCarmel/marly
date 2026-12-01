import type { NextRequest } from "next/server";
import { API_URL } from "@/lib/api";
import { lireJeton } from "@/lib/session";

// Téléchargement de la DSF au format Excel DGI, préparée par l'API
export async function GET(requete: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const annee = requete.nextUrl.searchParams.get("annee") ?? "";
  const retour = (message: string) =>
    new Response(null, {
      status: 303,
      headers: {
        Location: `/dossiers/${encodeURIComponent(id)}/etats?annee=${encodeURIComponent(annee)}&erreur=${encodeURIComponent(message)}`,
      },
    });

  const jeton = await lireJeton();
  if (!jeton) {
    return new Response(null, { status: 303, headers: { Location: "/connexion" } });
  }

  let reponse: Response;
  try {
    reponse = await fetch(
      `${API_URL}/dossiers/${encodeURIComponent(id)}/dsf?annee=${encodeURIComponent(annee)}`,
      { headers: { Authorization: `Bearer ${jeton}` }, cache: "no-store" },
    );
  } catch {
    return retour("Le serveur Marly est injoignable. Réessaie dans un instant.");
  }
  if (reponse.status === 401) {
    return new Response(null, { status: 303, headers: { Location: "/connexion?expiree=1" } });
  }
  if (!reponse.ok) {
    const corps = (await reponse.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(corps?.message) ? corps.message[0] : corps?.message;
    return retour(message ?? "La préparation de la DSF a échoué. Réessaie.");
  }

  return new Response(reponse.body, {
    headers: {
      "Content-Type":
        reponse.headers.get("Content-Type") ??
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": reponse.headers.get("Content-Disposition") ?? 'attachment; filename="DSF.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}