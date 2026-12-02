import type { IndicateursConseil } from "@/lib/api";

const nombre = new Intl.NumberFormat("fr-FR");

function Variation({ actuel, avant, inverse = false }: { actuel: number; avant: number; inverse?: boolean }) {
  if (avant === 0) return <span className="text-[13px] text-muted">pas de comparaison</span>;
  const pourcent = Math.round(((actuel - avant) / Math.abs(avant)) * 100);
  if (pourcent === 0) return <span className="text-[13px] text-muted">stable</span>;
  // Pour les charges, une hausse est une mauvaise nouvelle
  const bonne = inverse ? pourcent < 0 : pourcent > 0;
  return (
    <span className={`text-[13px] font-medium ${bonne ? "text-success-ink" : "text-danger-ink"}`}>
      {pourcent > 0 ? "▲" : "▼"} {Math.abs(pourcent)} % sur le mois précédent
    </span>
  );
}

function Carte({
  libelle,
  valeur,
  avant,
  inverse,
  sansComparaison,
}: {
  libelle: string;
  valeur: number;
  avant: number;
  inverse?: boolean;
  sansComparaison?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line bg-surface px-4 py-3.5">
      <span className="text-sm text-muted">{libelle}</span>
      <strong className={`text-[22px] font-bold leading-7 tabular-nums ${valeur < 0 ? "text-danger-ink" : ""}`}>
        {nombre.format(valeur)} <span className="text-sm font-medium">FCFA</span>
      </strong>
      {!sansComparaison && <Variation actuel={valeur} avant={avant} inverse={inverse} />}
    </div>
  );
}

// Les chiffres du mois, comparés au mois précédent : même affichage pour le cabinet et l'entreprise
export function IndicateursConseilVue({ m, p }: { m: IndicateursConseil; p: IndicateursConseil }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Carte libelle="Chiffre d'affaires" valeur={m.chiffreAffaires} avant={p.chiffreAffaires} />
        <Carte libelle="Marge sur achats" valeur={m.margeBrute} avant={p.margeBrute} />
        <Carte libelle="Charges du mois" valeur={m.charges} avant={p.charges} inverse />
        <Carte libelle="Résultat du mois" valeur={m.resultat} avant={p.resultat} />
        <Carte libelle="Trésorerie en fin de mois" valeur={m.tresorerie} avant={p.tresorerie} />
        <Carte libelle="Clients qui doivent encore" valeur={m.creancesClients} avant={p.creancesClients} sansComparaison />
      </div>
      {m.postes.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface px-4 py-3.5">
          <span className="text-sm font-medium text-muted">Principales charges du mois</span>
          {m.postes.map((poste) => (
            <div key={poste.libelle} className="flex justify-between gap-3 text-[15px]">
              <span>{poste.libelle}</span>
              <span className="tabular-nums">{nombre.format(poste.montant)} FCFA</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}