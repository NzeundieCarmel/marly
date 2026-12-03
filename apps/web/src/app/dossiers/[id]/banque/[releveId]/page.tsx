import Link from "next/link";
import { Suspense } from "react";
import { lireReleve, type LigneReleveDetail } from "@/lib/api";
import { CadreCabinet } from "@/components/cadre-cabinet";
import { Pastille } from "@/components/pastille";
import { ignorerLigne, passerLigne, relancerRapprochement, retablirLigne, supprimerReleve } from "../actions";

const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-survol";
const BOUTON_PRINCIPAL =
  "inline-flex h-10 items-center rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-action-hover";
const BOUTON_LIEN = "text-[13px] text-link underline underline-offset-[3px]";
const CHAMP = "h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink";

const nombre = new Intl.NumberFormat("fr-FR");
const fcfa = (n: number) => `${nombre.format(n)} FCFA`;
const signe = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${nombre.format(Math.abs(n))}`;
const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

// Contreparties proposées pour une opération de banque
const CONTREPARTIES: { compte: string; libelle: string }[] = [
  { compte: "411", libelle: "Clients (encaissement)" },
  { compte: "401", libelle: "Fournisseurs (paiement)" },
  { compte: "631", libelle: "Frais bancaires" },
  { compte: "671", libelle: "Intérêts des emprunts" },
  { compte: "771", libelle: "Intérêts reçus" },
  { compte: "421", libelle: "Personnel, avances et acomptes" },
  { compte: "422", libelle: "Personnel, salaires à payer" },
  { compte: "431", libelle: "CNPS" },
  { compte: "447", libelle: "État, impôts retenus" },
  { compte: "585", libelle: "Virements de fonds (entre banque et caisse)" },
  { compte: "571", libelle: "Caisse" },
  { compte: "658", libelle: "Charges diverses" },
  { compte: "758", libelle: "Produits divers" },
];

// Compte le plus probable d'après le libellé de la banque ; le comptable peut toujours le changer
function deviner(l: LigneReleveDetail): string {
  const t = l.libelle
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/frais|commission|agios|tenue de compte|cotisation carte|com\.|taxe sur|tva sur frais|sms/.test(t)) return "631";
  if (/interet/.test(t)) return l.montant > 0 ? "771" : "671";
  if (/cnps/.test(t)) return "431";
  if (/impot|dgi|tresor public|\birpp\b|patente/.test(t)) return "447";
  if (/salaire|paie|\bsal\b/.test(t)) return "422";
  if (/versement especes|vers\. esp|depot especes|retrait|dab|gab/.test(t)) return "585";
  return l.montant > 0 ? "411" : "401";
}

const MESSAGES: Record<string, string> = {
  passee: "Écriture passée au journal de trésorerie.",
  ignoree: "Opération mise de côté.",
  retablie: "Opération remise à traiter.",
};

function Etat({ statut, ecriture }: Pick<LigneReleveDetail, "statut" | "ecriture">) {
  const ref = ecriture ? `${ecriture.journal} n° ${ecriture.numero} du ${date(ecriture.date)}` : "";
  if (statut === "RAPPROCHEE") return <Pastille ton="success">Rapprochée · {ref}</Pastille>;
  if (statut === "PASSEE") return <Pastille ton="info">Passée · {ref}</Pastille>;
  return <Pastille ton="neutral">Mise de côté</Pastille>;
}

type Recherche = Promise<{ erreur?: string; ok?: string }>;

async function ContenuReleve({
  params,
  recherche,
}: {
  params: Promise<{ id: string; releveId: string }>;
  recherche: Recherche;
}) {
  const [{ id, releveId }, { erreur, ok }] = await Promise.all([params, recherche]);
  const r = await lireReleve(id, releveId);
  const aTraiter = r.lignes.filter((l) => l.statut === "A_RAPPROCHER");
  const traitees = r.lignes.filter((l) => l.statut !== "A_RAPPROCHER");
  const passees = r.lignes.some((l) => l.statut === "PASSEE");
  const e = r.etat;
  const ecart = e.soldeReleveCorrige === null ? null : e.soldeComptaCorrige - e.soldeReleveCorrige;
  const messageOk = ok?.startsWith("rapproche-")
    ? `${ok.slice(10)} opération${Number(ok.slice(10)) > 1 ? "s" : ""} de plus retrouvée${Number(ok.slice(10)) > 1 ? "s" : ""} dans la comptabilité.`
    : ok
      ? MESSAGES[ok]
      : undefined;
  const cache = (ligneId?: string) => (
    <>
      <input type="hidden" name="dossierId" value={id} />
      <input type="hidden" name="releveId" value={r.id} />
      {ligneId && <input type="hidden" name="ligneId" value={ligneId} />}
    </>
  );

  return (
    <CadreCabinet actif="dossiers">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/clients" className="underline">Dossiers clients</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}`} className="underline">{r.raisonSociale}</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/dossiers/${id}/banque`} className="underline">Banque</Link>
        <span aria-hidden="true">›</span>
        <span>Relevé du {date(r.du)} au {date(r.au)}</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-[34px] text-heading">
            {r.banque ?? r.intituleCompte} · du {date(r.du)} au {date(r.au)}
          </h1>
          <p className="text-sm text-muted">
            Compte {r.compte} ({r.intituleCompte}) · {r.lignes.length} opération{r.lignes.length > 1 ? "s" : ""}
            {aTraiter.length > 0 ? ` · ${aTraiter.length} à traiter` : " · tout est traité"}
          </p>
        </div>
        <form action={relancerRapprochement}>
          {cache()}
          <button type="submit" className={BOUTON_SECONDAIRE}>
            Rechercher à nouveau dans la comptabilité
          </button>
        </form>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">{erreur}</p>
      )}
      {messageOk && (
        <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-ink">{messageOk}</p>
      )}

      <section aria-labelledby="titre-etat" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-etat" className="text-lg font-bold">État de rapprochement au {date(r.au)}</h2>
          {ecart === null ? (
            <Pastille ton="neutral">Solde du relevé non saisi</Pastille>
          ) : ecart === 0 ? (
            <Pastille ton="success">Rapprochement juste</Pastille>
          ) : (
            <Pastille ton="warning">Écart de {fcfa(Math.abs(ecart))}</Pastille>
          )}
        </div>
        <div className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          <dl className="flex flex-col">
            <div className="flex justify-between gap-4 border-b border-line py-1.5">
              <dt>Solde du compte {r.compte} dans Marly</dt>
              <dd className="tabular-nums">{fcfa(e.soldeCompta)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-1.5">
              <dt>+ opérations du relevé pas encore comptabilisées</dt>
              <dd className="tabular-nums">{signe(e.totalNonComptabilise)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 font-bold">
              <dt>Solde comptable corrigé</dt>
              <dd className="tabular-nums">{fcfa(e.soldeComptaCorrige)}</dd>
            </div>
          </dl>
          <dl className="flex flex-col">
            <div className="flex justify-between gap-4 border-b border-line py-1.5">
              <dt>Solde du relevé</dt>
              <dd className="tabular-nums">{e.soldeReleve === null ? "non saisi" : fcfa(e.soldeReleve)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-1.5">
              <dt>+ écritures pas encore passées en banque</dt>
              <dd className="tabular-nums">{signe(e.totalSansReleve)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 font-bold">
              <dt>Solde bancaire corrigé</dt>
              <dd className="tabular-nums">{e.soldeReleveCorrige === null ? "—" : fcfa(e.soldeReleveCorrige)}</dd>
            </div>
          </dl>
        </div>
        {ecart !== null && ecart !== 0 && (
          <p className="text-[13px] leading-[19px] text-muted">
            Un écart vient en général d&apos;une opération mise de côté, d&apos;une écriture de banque antérieure au relevé et jamais
            pointée, ou d&apos;un solde d&apos;ouverture différent de celui de la banque.
          </p>
        )}
      </section>

      <section id="a-traiter" aria-labelledby="titre-a-traiter" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="titre-a-traiter" className="border-b border-line px-6 py-4 text-lg font-bold">
          Opérations à traiter ({aTraiter.length})
        </h2>
        {aTraiter.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted">Toutes les opérations du relevé sont rapprochées ou passées.</p>
        ) : (
          <ul className="flex flex-col">
            {aTraiter.map((l) => (
              <li key={l.id} className="flex flex-col gap-3 border-t border-line px-6 py-4 first:border-t-0">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="flex flex-col">
                    <span className="font-medium">{l.libelle}</span>
                    <span className="text-[13px] text-muted">{date(l.date)} · pas d&apos;écriture du même montant en banque</span>
                  </span>
                  <span className={`font-bold tabular-nums ${l.montant > 0 ? "text-success-ink" : ""}`}>
                    {signe(l.montant)} FCFA
                  </span>
                </div>
                <form action={passerLigne} className="flex flex-wrap items-end gap-3">
                  {cache(l.id)}
                  <label className="flex flex-col gap-1 text-[13px] text-muted">
                    Contrepartie
                    <input
                      name="compte"
                      required
                      inputMode="numeric"
                      pattern="[1-8][0-9]{1,9}"
                      list="contreparties"
                      defaultValue={deviner(l)}
                      className={`${CHAMP} w-28 tabular-nums`}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] text-muted">
                    Libellé de l&apos;écriture
                    <input name="libelle" maxLength={120} defaultValue={l.libelle.slice(0, 120)} className={`${CHAMP} w-72`} />
                  </label>
                  <button type="submit" className={BOUTON_PRINCIPAL}>
                    Passer l&apos;écriture
                  </button>
                  <button type="submit" formAction={ignorerLigne} formNoValidate className={BOUTON_SECONDAIRE}>
                    Mettre de côté
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <datalist id="contreparties">
          {CONTREPARTIES.map((c) => (
            <option key={c.compte} value={c.compte}>
              {c.libelle}
            </option>
          ))}
        </datalist>
      </section>

      {r.sansReleve.length > 0 && (
        <section aria-labelledby="titre-sans-releve" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
          <h2 id="titre-sans-releve" className="border-b border-line px-6 py-4 text-lg font-bold">
            Écritures de la période absentes du relevé ({r.sansReleve.length})
          </h2>
          <p className="px-6 pt-4 text-[13px] text-muted">
            Chèques pas encore encaissés, virements en route, ou erreur de saisie : à vérifier avec le client.
          </p>
          <table className="w-full text-sm">
            <thead className="text-left text-[13px] text-muted">
              <tr>
                <th className="px-6 py-2 font-medium">Date</th>
                <th className="px-2 py-2 font-medium">Écriture</th>
                <th className="px-2 py-2 font-medium">Libellé</th>
                <th className="px-6 py-2 text-right font-medium">Montant</th>
              </tr>
            </thead>
            <tbody>
              {r.sansReleve.map((m) => (
                <tr key={m.id} className="border-t border-line">
                  <td className="whitespace-nowrap px-6 py-2 tabular-nums">{date(m.date)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{m.journal} n° {m.numero}</td>
                  <td className="px-2 py-2">{m.libelle}</td>
                  <td className="px-6 py-2 text-right tabular-nums">{signe(m.montant)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {traitees.length > 0 && (
        <section aria-labelledby="titre-traitees" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
          <h2 id="titre-traitees" className="border-b border-line px-6 py-4 text-lg font-bold">
            Opérations traitées ({traitees.length})
          </h2>
          <ul className="flex flex-col">
            {traitees.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-3 first:border-t-0">
                <span className="flex flex-col">
                  <span className="text-sm">{l.libelle}</span>
                  <span className="text-[13px] text-muted">{date(l.date)}</span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <span className="text-sm tabular-nums">{signe(l.montant)}</span>
                  <Etat statut={l.statut} ecriture={l.ecriture} />
                  {l.statut !== "PASSEE" && (
                    <form action={retablirLigne}>
                      {cache(l.id)}
                      <button type="submit" className={BOUTON_LIEN}>
                        {l.statut === "RAPPROCHEE" ? "Défaire" : "Remettre à traiter"}
                      </button>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!passees && (
        <form action={supprimerReleve} className="self-start">
          {cache()}
          <button type="submit" className={BOUTON_LIEN}>
            Supprimer ce relevé (import erroné)
          </button>
        </form>
      )}

      <p className="text-[13px] leading-[19px] text-muted">
        Une entrée d&apos;argent passe au débit du compte {r.compte}, une sortie au crédit, au journal{" "}
        {r.compte.startsWith("55") ? "MM" : "BQ"}. Une écriture passée depuis le relevé se corrige dans la comptabilité.
      </p>
    </CadreCabinet>
  );
}

export default function PageReleve({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; releveId: string }>;
  searchParams: Recherche;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Chargement du relevé…</p>}>
      <ContenuReleve params={params} recherche={searchParams} />
    </Suspense>
  );
}