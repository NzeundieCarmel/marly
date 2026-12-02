import Link from "next/link";
import { Suspense } from "react";
import { lireDiscussion } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { FilMessages } from "@/components/fil-messages";
import { RafraichirAuto } from "@/components/rafraichir-auto";
import { envoyerMessageCabinet } from "@/app/messages/actions";

type Recherche = Promise<{ erreur?: string }>;

async function ContenuDiscussion({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { erreur }] = await Promise.all([params, recherche]);
  const d = await lireDiscussion(id);

  return (
    <CadreCabinet actif="messages">
      <RafraichirAuto />
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/messages" className="underline">Messages</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{d.raisonSociale}</Link>
      </nav>
      <h1 className="text-[28px] font-bold leading-[34px] text-heading">Discussion avec {d.raisonSociale}</h1>

      <div className="flex max-w-[760px] flex-col gap-5">
        <FilMessages
          messages={d.messages}
          cote="cabinet"
          vide="Aucun message. Le gérant verra ton message sur son téléphone, dans Marly."
        />

        {erreur && (
          <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
        )}

        <form id="ecrire" action={envoyerMessageCabinet} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <input type="hidden" name="dossierId" value={id} />
          <label htmlFor="texte" className="text-sm font-medium">Ton message</label>
          <textarea
            id="texte"
            name="texte"
            required
            maxLength={2000}
            rows={3}
            className="rounded-xl border border-line-strong bg-surface px-3 py-2 text-[15px] text-ink"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] text-muted">Le gérant est prévenu sur son écran Marly.</span>
            <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-action px-5 font-bold text-white hover:bg-action-hover">
              Envoyer
            </button>
          </div>
        </form>
      </div>
    </CadreCabinet>
  );
}

export default function PageDiscussion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement de la discussion…</p>}>
      <ContenuDiscussion params={params} recherche={searchParams} />
    </Suspense>
  );
}