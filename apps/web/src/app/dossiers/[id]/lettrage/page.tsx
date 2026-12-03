import Link from "next/link";
import { Suspense } from "react";
import { lireLettrage } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille } from "@/components/pastille";
import { delettrer, lettrerAuto } from "./actions";
import { GroupeTiers } from "./groupe-tiers";

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";
const BOUTON_PRINCIPAL =
  "inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover";

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

function message(ok: string | undefined): string | null {
  if (!ok) return null;
  const [type, a, b] = ok.split("-");
  if (type === "lettre") return `Lignes lettrées sous la lettre ${a}.`;
  if (type === "delettre") return `Lettrage ${a} défait : les lignes sont de nouveau à lettrer.`;
  if (type === "auto") {
    const n = Number(a);
    return n === 0
      ? "Aucun nouveau lettrage trouvé automatiquement. Le reste se lettre à la main."
      : `${n} lettrage${n > 1 ? "s" : ""} automatique${n > 1 ? "s" : ""} (${b} lignes).`;
  }
  return null;
}

type Recherche = Promise<{ compte?: string; erreur?: string; ok?: string }>;

async function ContenuLettrage({ params, recherche }: { params: Promise<{ id: string }>; recherche: Recherche }) {
  const [{ id }, { compte, erreur, ok }] = await Promise.all([params, recherche]);
  const l = await lireLettrage(id, compte);
  const actuel = l.comptes.find((c) => c.compte === l.compte);
  const totalNonLettres = l.comptes.reduce((s, c) => s + c.nonLettres, 0);
  const info = message(ok);

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/clients" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{l.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <span>Lettrage</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Lettrage des comptes de tiers</h1>
          <p className="text-sm text-muted">
            {l.raisonSociale} · {totalNonLettres} ligne{totalNonLettres > 1 ? "s" : ""} non lettrée{totalNonLettres > 1 ? "s" : ""}
          </p>
        </div>
        <form action={lettrerAuto} className="flex flex-wrap gap-2">
          <input type="hidden" name="dossierId" value={id} />
          <input type="hidden" name="compte" value={l.compte} />
          <button type="submit" name="portee" value="compte" className={BOUTON_SECONDAIRE}>
            Lettrer automatiquement le {l.compte}
          </button>
          <button type="submit" name="portee" value="tous" className={BOUTON_PRINCIPAL}>
            Lettrer automatiquement tous les comptes
          </button>
        </form>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
      )}
      {info && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">{info}</p>
      )}

      <nav aria-label="Comptes de tiers" className="flex flex-wrap gap-2">
        {l.comptes.length === 0 && (
          <p className="text-sm text-muted">Tous les comptes de tiers sont lettrés.</p>
        )}
        {l.comptes.map((c) => (
          <Link
            key={c.compte}
            href={`/dossiers/${id}/lettrage?compte=${c.compte}`}
            aria-current={c.compte === l.compte ? "page" : undefined}
            className={`flex flex-col rounded-xl border px-4 py-2 text-sm ${
              c.compte === l.compte ? "border-action bg-info-bg" : "border-line bg-surface hover:bg-survol"
            }`}
          >
            <span className="font-bold">
              {c.compte} · {c.intitule}
            </span>
            <span className="text-[13px] text-muted">
              {c.nonLettres} à lettrer · solde {fcfa(c.solde)}
            </span>
          </Link>
        ))}
      </nav>

      <section aria-labelledby="titre-a-lettrer" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
          <h2 id="titre-a-lettrer" className="text-lg font-bold">
            {l.compte} · {l.intitule} : à lettrer
          </h2>
          {actuel && <Pastille ton="warning">{actuel.nonLettres} ligne{actuel.nonLettres > 1 ? "s" : ""}</Pastille>}
        </div>
        {l.groupes.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">Aucune ligne à lettrer sur ce compte.</p>
        ) : (
          l.groupes.map((g) => (
            <GroupeTiers
              key={g.tiers ?? ""}
              dossierId={id}
              compte={l.compte}
              tiers={g.tiers}
              solde={g.solde}
              mouvements={g.mouvements}
            />
          ))
        )}
      </section>

      {l.lettres.length > 0 && (
        <section aria-labelledby="titre-lettres" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
          <h2 id="titre-lettres" className="border-b border-line px-6 py-4 text-lg font-bold">
            Derniers lettrages du {l.compte}
          </h2>
          <ul className="flex flex-col">
            {l.lettres.map((x) => (
              <li key={x.lettre} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-3 first:border-t-0">
                <span className="flex items-center gap-3">
                  <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-neutral-bg px-2 font-mono text-sm font-bold text-neutral-ink">
                    {x.lettre}
                  </span>
                  <span className="flex flex-col">
                    <span className="text-sm">{x.tiers ?? "Sans tiers"}</span>
                    <span className="text-[13px] text-muted">
                      {fcfa(x.montant)} · {x.lignes} lignes{x.le ? ` · le ${date(x.le)}` : ""}
                    </span>
                  </span>
                </span>
                <form action={delettrer}>
                  <input type="hidden" name="dossierId" value={id} />
                  <input type="hidden" name="compte" value={l.compte} />
                  <input type="hidden" name="lettre" value={x.lettre} />
                  <button type="submit" className="text-[13px] text-link underline underline-offset-[3px]">
                    Défaire
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-[13px] leading-[19px] text-muted">
        Lettrer, c&apos;est relier une facture à son paiement sur le même compte : une fois lettrées, les deux lignes
        disparaissent de la liste et le solde restant montre ce que chaque tiers doit vraiment. Le lettrage automatique associe
        une facture et un paiement du même montant pour le même tiers, puis lettre ensemble les lignes d&apos;un tiers dont le
        total tombe à zéro. Un paiement sans nom de tiers n&apos;est lettré que si un seul montant lui correspond. Un paiement
        partiel se lettre à la main, une fois la facture entièrement payée.
      </p>
    </CadreCabinet>
  );
}

export default function PageLettrage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement du lettrage…</p>}>
      <ContenuLettrage params={params} recherche={searchParams} />
    </Suspense>
  );
}