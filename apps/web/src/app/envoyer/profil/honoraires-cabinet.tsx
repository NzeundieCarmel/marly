import Link from "next/link";
import { lireMesHonoraires, type EtatHonoraires } from "@/lib/api";

const ETATS: Record<EtatHonoraires, { texte: string; classe: string }> = {
  EN_RETARD: { texte: "En retard", classe: "text-danger-ink" },
  A_PAYER: { texte: "À payer", classe: "text-info-ink" },
  PARTIELLE: { texte: "Payée en partie", classe: "text-warning-ink" },
  PAYEE: { texte: "Payée", classe: "text-success-ink" },
  ANNULEE: { texte: "Annulée", classe: "text-muted" },
};

const nombre = new Intl.NumberFormat("fr-FR");
const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

// Les factures d'honoraires que le cabinet a adressées à l'entreprise
export async function HonorairesCabinet() {
  const { factures, du, enRetard } = await lireMesHonoraires();
  if (factures.length === 0) return null;

  return (
    <section aria-labelledby="titre-honoraires" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-col gap-0.5 px-4 py-3">
        <h2 id="titre-honoraires" className="text-base font-bold">Honoraires de votre cabinet</h2>
        <span className={`text-sm ${enRetard > 0 ? "font-bold text-danger-ink" : "text-muted"}`}>
          {du > 0
            ? `Reste à payer : ${nombre.format(du)} FCFA${enRetard > 0 ? ` dont ${nombre.format(enRetard)} FCFA en retard` : ""}`
            : "Toutes vos factures sont réglées."}
        </span>
      </div>
      {factures.slice(0, 6).map((f) => (
        <Link
          key={f.id}
          href={`/envoyer/honoraires/${f.id}`}
          className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 hover:bg-survol"
        >
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[15px] font-medium">{f.libelle}</span>
            <span className="text-[13px] text-muted">
              {f.numero} · à payer avant le {dateFr(f.dateEcheance)}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end">
            <span className="text-[15px] font-medium tabular-nums">{nombre.format(f.totalTtc)} FCFA</span>
            <span className={`text-[13px] ${ETATS[f.etat].classe}`}>{ETATS[f.etat].texte}</span>
          </span>
        </Link>
      ))}
    </section>
  );
}