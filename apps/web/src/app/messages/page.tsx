import Link from "next/link";
import { Suspense } from "react";
import { listerDiscussions } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille } from "@/components/pastille";
import { RafraichirAuto } from "@/components/rafraichir-auto";

const jour = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Douala",
});

async function ContenuMessages() {
  const discussions = await listerDiscussions();
  const nonLus = discussions.reduce((s, d) => s + d.nonLus, 0);
  const actives = discussions.filter((d) => d.dernier);
  const sansMessage = discussions.filter((d) => !d.dernier);

  return (
    <CadreCabinet actif="messages">
      <RafraichirAuto />
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] font-bold leading-[34px] text-heading">Messages</h1>
        <p className="text-sm text-muted">
          {nonLus > 0 ? `${nonLus} message${nonLus > 1 ? "s" : ""} non lu${nonLus > 1 ? "s" : ""}` : "Tout est lu"} ·{" "}
          {actives.length} discussion{actives.length > 1 ? "s" : ""}
        </p>
      </header>

      <section aria-labelledby="titre-discussions" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-discussions" className="border-b border-line px-6 py-4 text-lg font-bold">Discussions avec les clients</h2>
        {actives.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">
            Aucun message pour l&apos;instant. Ouvre un dossier et clique sur « Messages » pour écrire au gérant.
          </p>
        ) : (
          <ul className="flex flex-col">
            {actives.map((d) => (
              <li key={d.dossierId} className="border-t border-line first:border-t-0">
                <Link
                  href={`/dossiers/${d.dossierId}/messages`}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-survol"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={d.nonLus > 0 ? "font-bold" : "font-medium"}>{d.raisonSociale}</span>
                    <span className="truncate text-sm text-muted">
                      {d.dernier?.deCabinet ? "Vous : " : `${d.dernier?.auteurNom} : `}
                      {d.dernier?.texte}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    {d.nonLus > 0 && <Pastille ton="warning">{d.nonLus} non lu{d.nonLus > 1 ? "s" : ""}</Pastille>}
                    <span className="text-[13px] text-muted">{d.dernier ? jour.format(new Date(d.dernier.creeLe)) : ""}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sansMessage.length > 0 && (
        <section aria-labelledby="titre-sans" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
          <h2 id="titre-sans" className="text-lg font-bold">Écrire à un autre client</h2>
          <div className="flex flex-wrap gap-2">
            {sansMessage.map((d) => (
              <Link
                key={d.dossierId}
                href={`/dossiers/${d.dossierId}/messages`}
                className="flex h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm hover:bg-survol"
              >
                {d.raisonSociale}
              </Link>
            ))}
          </div>
        </section>
      )}
    </CadreCabinet>
  );
}

export default function PageMessages() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement des messages…</p>}>
      <ContenuMessages />
    </Suspense>
  );
}