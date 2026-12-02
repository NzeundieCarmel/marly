import Link from "next/link";
import { lireMonConseil } from "@/lib/api";

const nombre = new Intl.NumberFormat("fr-FR");

// Sur l'écran d'accueil : le dernier bilan publié par le cabinet
export async function CarteConseil() {
  const { bilan } = await lireMonConseil();
  if (!bilan) return null;
  const m = bilan.indicateurs;

  return (
    <Link
      href={`/envoyer/conseil/${bilan.mois}`}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 hover:bg-survol"
    >
      <span className="flex items-center justify-between gap-2">
        <strong className="text-base text-heading">Votre bilan de {bilan.libelle}</strong>
        <span className="text-sm font-bold text-link underline">Voir</span>
      </span>
      <span className="grid grid-cols-3 gap-2 text-center">
        {[
          { libelle: "Ventes", valeur: m.chiffreAffaires },
          { libelle: "Résultat", valeur: m.resultat },
          { libelle: "Trésorerie", valeur: m.tresorerie },
        ].map((c) => (
          <span key={c.libelle} className="flex flex-col rounded-xl bg-sunken px-2 py-2">
            <span className="text-[12px] text-muted">{c.libelle}</span>
            <span className={`text-[15px] font-bold tabular-nums ${c.valeur < 0 ? "text-danger-ink" : ""}`}>
              {nombre.format(c.valeur)}
            </span>
          </span>
        ))}
      </span>
      {bilan.commentaire && (
        <span className="line-clamp-2 text-sm leading-5 text-muted">« {bilan.commentaire} »</span>
      )}
    </Link>
  );
}