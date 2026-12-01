import type { FactureDocument, FactureHonorairesDetail } from "./api";

const dateFr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

// Le même gabarit que les factures des entreprises : le cabinet est l'émetteur, le client est le dossier
export function documentHonoraires(f: FactureHonorairesDetail): FactureDocument {
  const c = f.cabinet;
  return {
    type: "FACTURE",
    statut: "EMISE",
    numero: f.numero,
    dateEmission: f.dateEmission,
    dateEcheance: f.dateEcheance,
    regime: "REEL",
    tauxTva: f.tauxTva,
    tauxRetenue: 0,
    totalHt: f.montantHt,
    totalTva: f.tva,
    totalTtc: f.totalTtc,
    retenue: 0,
    netAPayer: f.totalTtc,
    client: { nom: f.client, adresse: null, niu: f.clientNiu, telephone: null, email: null },
    emetteur: {
      raisonSociale: c.nom,
      niu: c.niu,
      rccm: c.rccm,
      regime: "REEL",
      formeJuridique: "Cabinet d'expertise comptable",
      adresse: [c.adresse, c.ville].filter(Boolean).join(", ") || null,
      telephone: c.telephone,
      email: c.email,
      centreImpots: null,
      banque: c.banque,
      compte: c.compte,
      conditionsPaiement: `Payable avant le ${dateFr(f.dateEcheance)}.`,
      penalitesRetard: null,
    },
    lignes: [
      { designation: f.libelle, detail: "Selon la lettre de mission", quantite: 1, prixUnitaire: f.montantHt, totalHt: f.montantHt },
    ],
    factureOrigine: null,
    avoir: null,
  };
}