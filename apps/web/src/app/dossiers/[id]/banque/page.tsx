import Link from "next/link";
import { Suspense } from "react";
import { lireBanque } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille } from "@/components/pastille";

const BOUTON_PRINCIPAL =
  "inline-flex h-11 items-center rounded-xl bg-action px-[18px] text-[15px] font-bold text-white hover:bg-action-hover";

const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

type Recherche = Promise<{ ok?: string }>;

async function ContenuBanque({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { ok }] = await Promise.all([params, recherche]);
  const b = await lireBanque(id);
  const aTraiter = b.releves.reduce((s, r) => s + r.aTraiter, 0);

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/clients" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{b.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Banque</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Banque et rapprochement</h1>
          <p className="text-sm text-muted">
            {b.raisonSociale} · {b.releves.length} relevé{b.releves.length > 1 ? "s" : ""}
            {aTraiter > 0 ? ` · ${aTraiter} opération${aTraiter > 1 ? "s" : ""} à traiter` : ""}
          </p>
        </div>
        <Link href={`/dossiers/${id}/banque/importer`} className={BOUTON_PRINCIPAL}>
          Importer un relevé
        </Link>
      </header>

      {ok === "supprime" && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">Relevé supprimé.</p>
      )}

      <section aria-labelledby="titre-releves" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-releves" className="border-b border-line px-6 py-4 text-lg font-bold">Relevés importés</h2>
        {b.releves.length === 0 ? (
          <div className="flex flex-col gap-2 px-6 py-5 text-sm text-muted">
            <p>Aucun relevé pour l&apos;instant.</p>
            <p>
              Demande au client le relevé du mois au format CSV ou Excel (sa banque le propose dans l&apos;espace en ligne), puis
              importe-le : Marly retrouve les écritures déjà passées et te montre ce qui manque.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col">
            {b.releves.map((r) => (
              <li key={r.id} className="border-t border-line first:border-t-0">
                <Link
                  href={`/dossiers/${id}/banque/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-survol"
                >
                  <span className="flex flex-col">
                    <span className="font-medium">
                      {r.banque ?? `Compte ${r.compte}`} · du {date(r.du)} au {date(r.au)}
                    </span>
                    <span className="text-[13px] text-muted">
                      Compte {r.compte} · {r.lignes} opération{r.lignes > 1 ? "s" : ""}
                      {r.nomFichier ? ` · ${r.nomFichier}` : ""}
                    </span>
                  </span>
                  {r.aTraiter > 0 ? (
                    <Pastille ton="warning">
                      {r.aTraiter} à traiter
                    </Pastille>
                  ) : (
                    <Pastille ton="success">Tout est rapproché</Pastille>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-[13px] leading-[19px] text-muted">
        Une opération du relevé est rapprochée quand une écriture du même montant existe sur le compte de banque, à 7 jours près.
        Pour les autres, Marly passe l&apos;écriture au journal de banque (BQ) ou de mobile money (MM) avec la contrepartie que tu
        choisis. Une opération déjà importée n&apos;est jamais importée deux fois.
      </p>
    </CadreCabinet>
  );
}

export default function PageBanque({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement…</p>}>
      <ContenuBanque params={params} recherche={searchParams} />
    </Suspense>
  );
}