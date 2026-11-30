import type { ModeCaisse } from "@/lib/api";

export type NatureMouvement = "DEPENSE" | "APPORT" | "RETRAIT_GERANT" | "VERSEMENT_BANQUE" | "RETRAIT_BANQUE";

export interface MouvementLu {
  id: string;
  nature: NatureMouvement;
  entree: boolean;
  libelle: string;
  montant: number;
  creeLe: string;
}

// Ce que l'API ajoute au bilan de la session depuis le bloc 8c
export interface ComplementSession {
  factures?: Record<ModeCaisse, number>;
  entrees?: number;
  sorties?: number;
  mouvements?: MouvementLu[];
}

export const NATURES: { valeur: NatureMouvement; libelle: string; entree: boolean; aide: string }[] = [
  { valeur: "DEPENSE", libelle: "Dépense", entree: false, aide: "Transport, carburant, crédit téléphone, petites réparations…" },
  { valeur: "VERSEMENT_BANQUE", libelle: "Versement en banque", entree: false, aide: "Espèces déposées sur le compte bancaire." },
  { valeur: "RETRAIT_GERANT", libelle: "Retrait du gérant", entree: false, aide: "Argent pris par le gérant pour lui-même." },
  { valeur: "APPORT", libelle: "Apport du gérant", entree: true, aide: "Argent personnel mis dans la caisse." },
  { valeur: "RETRAIT_BANQUE", libelle: "Retrait à la banque", entree: true, aide: "Espèces retirées du compte et mises en caisse." },
];

export const DEPENSES: { compte: string; libelle: string }[] = [
  { compte: "618", libelle: "Transport et déplacements" },
  { compte: "6053", libelle: "Carburant" },
  { compte: "6055", libelle: "Fournitures de bureau" },
  { compte: "624", libelle: "Entretien et réparations" },
  { compte: "628", libelle: "Téléphone et internet" },
  { compte: "631", libelle: "Frais bancaires et Mobile Money" },
  { compte: "658", libelle: "Autre dépense" },
];

export function libelleNature(n: NatureMouvement): string {
  return NATURES.find((x) => x.valeur === n)?.libelle ?? n;
}