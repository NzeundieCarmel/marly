import Link from "next/link";
import { Suspense } from "react";
import { lireHonoraires, lireProfil, type EtatHonoraires, type Periodicite } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille, type Ton } from "@/components/pastille";
import { facturerPeriode } from "./actions";

const ETATS: Record<EtatHonoraires, { ton: Ton; texte: string }> = {
  EN_RETARD: { ton: "danger", texte: "En retard" },
  A_PAYER: { ton: "info", texte: "À payer" },
  PARTIELLE: { ton: "warning", texte: "Payée en partie" },
  PAYEE: { ton: "success", texte: "Payée" },
  ANNULEE: { ton: "neutral", texte: "Annulée" },
};

const RYTHMES: Record<Periodicite, string> = {
  MENSUELLE: "par mois",
  TRIMESTRIELLE: "par trimestre",
  ANNUELLE: "par an",
};

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

type Recherche = Promise<{ creees?: string; erreur?: string }>;

function Chiffre({ libelle, valeur, ton }: { libelle: string; valeur: number; ton?: "danger" }) {
  return (
    <div className="flex min-w-[180px] flex-1 flex-col gap-1 rounded-2xl border border-line bg-surface px-5 py-4">
      <span className="text-sm text-muted">{libelle}</span>
      <strong className={`text-[24px] font-bold leading-[30px] tabular-nums ${ton === "danger" && valeur > 0 ? "text-danger-ink" : ""}`}>
        {fcfa(valeur)}
      </strong>
    </div>
  );
}

async function ContenuHonoraires({ recherche }: { recherche: Recherche }) {
  const [profil, tableau, { creees, erreur }] = await Promise.all([lireProfil(), lireHonoraires(), recherche]);
  const responsable = profil.role === "RESPONSABLE";
  const totalAFacturer = tableau.aFacturer.reduce((t, a) => t + a.totalTtc, 0);

  return (
    <CadreCabinet actif="honoraires">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted">{profil.cabinet}</span>
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">Honoraires</h1>
          <p className="text-sm text-muted">
            Les montants viennent des lettres de mission, sur la fiche de chaque client.
          </p>
        </div>
        <Link
          href="/honoraires/rentabilite"
          className="inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol"
        >
          Rentabilité par client
        </Link>
      </header>

      {creees !== undefined && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">
          {Number(creees) > 0
            ? `${creees} facture${Number(creees) > 1 ? "s" : ""} d'honoraires émise${Number(creees) > 1 ? "s" : ""}.`
            : "Aucune nouvelle facture : la période est déjà facturée."}
        </p>
      )}
      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">
          {erreur}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Chiffre libelle="À encaisser" valeur={tableau.resume.aEncaisser} />
        <Chiffre libelle="Dont en retard" valeur={tableau.resume.enRetard} ton="danger" />
        <Chiffre libelle="Facturé ce mois" valeur={tableau.resume.factureMois} />
        <Chiffre libelle="Encaissé ce mois" valeur={tableau.resume.encaisseMois} />
      </div>

      <section aria-labelledby="titre-a-facturer" className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-a-facturer" className="text-lg font-bold">
            À facturer pour la période en cours ({tableau.aFacturer.length})
          </h2>
          {responsable && tableau.aFacturer.length > 0 && (
            <form action={facturerPeriode}>
              <button type="submit" className="h-11 rounded-xl bg-action px-5 font-bold text-white hover:bg-action-hover">
                Émettre {tableau.aFacturer.length} facture{tableau.aFacturer.length > 1 ? "s" : ""} · {fcfa(totalAFacturer)}
              </button>
            </form>
          )}
        </div>
        {tableau.aFacturer.length === 0 ? (
          <p className="text-sm text-muted">
            Rien à facturer : chaque client sous lettre de mission a déjà sa facture pour la période.
          </p>
        ) : (
          <ul className="flex flex-col">
            {tableau.aFacturer.map((a) => (
              <li key={a.dossierId} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-2.5 first:border-t-0">
                <span className="flex flex-col">
                  <span className="font-medium">{a.raisonSociale}</span>
                  <span className="text-sm text-muted">{a.libelle}</span>
                </span>
                <span className="tabular-nums">{fcfa(a.totalTtc)}</span>
              </li>
            ))}
          </ul>
        )}
        {!responsable && (
          <p className="text-sm text-muted">Seul le responsable du cabinet émet les factures d&apos;honoraires.</p>
        )}
      </section>

      <section aria-labelledby="titre-clients" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-clients" className="border-b border-line px-6 py-4 text-lg font-bold">Qui me doit quoi</h2>
        {tableau.clients.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">
            Aucune lettre de mission pour l&apos;instant. Ouvre la fiche d&apos;un client pour fixer ses honoraires.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-[13px] text-muted">
                  <th className="px-6 py-2 font-medium">Client</th>
                  <th className="px-3 py-2 font-medium">Lettre de mission</th>
                  <th className="px-3 py-2 text-right font-medium">Reste dû</th>
                  <th className="px-6 py-2 text-right font-medium">Dont en retard</th>
                </tr>
              </thead>
              <tbody>
                {tableau.clients.map((c) => (
                  <tr key={c.dossierId} className="border-t border-line">
                    <td className="px-6 py-3">
                      <Link href={`/dossiers/${c.dossierId}`} className="font-medium underline underline-offset-[3px]">
                        {c.raisonSociale}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {c.lettre ? `${fcfa(c.lettre.montantHt)} HT ${RYTHMES[c.lettre.periodicite]}` : "Arrêtée"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.du > 0 ? fcfa(c.du) : "–"}</td>
                    <td className={`px-6 py-3 text-right tabular-nums ${c.enRetard > 0 ? "font-bold text-danger-ink" : ""}`}>
                      {c.enRetard > 0 ? fcfa(c.enRetard) : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="titre-factures" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-factures" className="border-b border-line px-6 py-4 text-lg font-bold">
          Factures d&apos;honoraires ({tableau.factures.length})
        </h2>
        {tableau.factures.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">Aucune facture émise pour l&apos;instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left text-[13px] text-muted">
                  <th className="px-6 py-2 font-medium">Numéro</th>
                  <th className="px-3 py-2 font-medium">Client</th>
                  <th className="px-3 py-2 font-medium">Objet</th>
                  <th className="px-3 py-2 font-medium">Échéance</th>
                  <th className="px-3 py-2 text-right font-medium">TTC</th>
                  <th className="px-3 py-2 text-right font-medium">Reste</th>
                  <th className="px-3 py-2 font-medium">État</th>
                  <th className="px-6 py-2"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {tableau.factures.map((f) => (
                  <tr key={f.id} className="border-t border-line">
                    <td className="whitespace-nowrap px-6 py-3 tabular-nums">{f.numero}</td>
                    <td className="px-3 py-3 font-medium">{f.client}</td>
                    <td className="px-3 py-3 text-muted">{f.libelle}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{dateFr(f.dateEcheance)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{nombre.format(f.totalTtc)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{f.reste > 0 ? nombre.format(f.reste) : "–"}</td>
                    <td className="px-3 py-3">
                      <Pastille ton={ETATS[f.etat].ton}>{ETATS[f.etat].texte}</Pastille>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <Link href={`/honoraires/${f.id}`} className="whitespace-nowrap font-bold text-link underline underline-offset-[3px]">
                        {f.reste > 0 && responsable ? "Encaisser" : "Voir"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </CadreCabinet>
  );
}

export default function PageHonoraires({ searchParams }: { searchParams: Recherche }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement des honoraires…</p>}>
      <ContenuHonoraires recherche={searchParams} />
    </Suspense>
  );
}