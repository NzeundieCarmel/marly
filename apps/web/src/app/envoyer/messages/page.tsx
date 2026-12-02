import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { lireMaDiscussion, lireProfil } from "@/lib/api";
import { CadreTelephone } from "@/components/cadre-telephone";
import { FilMessages } from "@/components/fil-messages";
import { IconeRetour } from "@/components/icones";
import { RafraichirAuto } from "@/components/rafraichir-auto";
import { envoyerMessageEntreprise } from "@/app/messages/actions";

type Recherche = Promise<{ erreur?: string }>;

async function ContenuMessages({ recherche }: { recherche: Recherche }) {
  const [{ erreur }, profil, d] = await Promise.all([recherche, lireProfil(), lireMaDiscussion()]);
  if (!profil.dossier) {
    redirect("/dossiers");
  }

  return (
    <CadreTelephone nomDossier={profil.dossier.raisonSociale} actif="messages">
      <RafraichirAuto />
      <div className="-ml-2 flex items-center gap-1">
        <Link
          href="/envoyer/accueil"
          aria-label="Retour à l'accueil"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-survol"
        >
          <IconeRetour width={22} height={22} />
        </Link>
        <h1 className="text-xl font-bold text-heading">
          {d.cabinet ? `Messages avec ${d.cabinet}` : "Messages"}
        </h1>
      </div>

      {!d.cabinet ? (
        <p className="rounded-2xl border border-line bg-surface p-4 text-[15px] leading-[22px] text-muted">
          Votre entreprise n&apos;est suivie par aucun cabinet. Quand un cabinet comptable suivra votre dossier, vous pourrez
          lui écrire ici.
        </p>
      ) : (
        <>
          <FilMessages
            messages={d.messages}
            cote="entreprise"
            vide="Aucun message pour l'instant. Posez votre question à votre cabinet : il vous répondra ici."
          />

          {erreur && (
            <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
          )}

          <form id="ecrire" action={envoyerMessageEntreprise} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
            <label htmlFor="texte" className="text-sm font-medium">Votre message</label>
            <textarea
              id="texte"
              name="texte"
              required
              maxLength={2000}
              rows={3}
              className="rounded-xl border border-line-strong bg-surface px-3 py-2 text-[15px] text-ink"
            />
            <button type="submit" className="flex h-12 items-center justify-center rounded-xl bg-action font-bold text-white hover:bg-action-hover">
              Envoyer
            </button>
          </form>
        </>
      )}
    </CadreTelephone>
  );
}

export default function PageMesMessages({ searchParams }: { searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuMessages recherche={searchParams} />
    </Suspense>
  );
}