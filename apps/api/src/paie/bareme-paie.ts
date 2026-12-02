// Règles de paie du Cameroun utilisées par Marly : tous les taux sont ici, et seulement ici.
// Sources : CGI (IRPP, CAC, CFC, FNE, RAV, TDL) et barèmes CNPS en vigueur en 2026.
// À faire relire par un expert-comptable ; un changement de loi de finances se corrige dans ce fichier.

export interface Tranche {
  jusqua: number; // borne haute incluse ; Infinity pour la dernière tranche
  montant: number;
}

export const CNPS = {
  plafondMensuel: 750_000,
  pensionSalarie: 4.2,
  pensionEmployeur: 4.2,
  // Prestations familiales : 7 % au régime général, 5,65 % en agricole, 3,7 % en enseignement privé
  prestationsFamiliales: 7,
  // Accidents du travail : 1,75 %, 2,5 % ou 5 % selon le risque, sans plafond
  accidentsTravail: 1.75,
};

export const IRPP = {
  // Pas de retenue sous ce brut taxable mensuel
  seuilMensuel: 62_000,
  fraisProfessionnels: 30,
  plafondFraisProfessionnels: 4_800_000,
  abattementAnnuel: 500_000,
  // Barème annuel sur le revenu net imposable
  bareme: [
    { jusqua: 2_000_000, taux: 10 },
    { jusqua: 3_000_000, taux: 15 },
    { jusqua: 5_000_000, taux: 25 },
    { jusqua: Infinity, taux: 35 },
  ],
  // Centimes additionnels communaux : 10 % de l'IRPP
  cac: 10,
};

export const CFC = { salarie: 1, employeur: 1.5 };
export const FNE = { employeur: 1 };

// Redevance audiovisuelle, sur le brut taxable mensuel
export const RAV: Tranche[] = [
  { jusqua: 50_000, montant: 0 },
  { jusqua: 100_000, montant: 750 },
  { jusqua: 200_000, montant: 1_950 },
  { jusqua: 300_000, montant: 3_250 },
  { jusqua: 400_000, montant: 4_550 },
  { jusqua: 500_000, montant: 5_850 },
  { jusqua: 600_000, montant: 7_150 },
  { jusqua: 700_000, montant: 8_450 },
  { jusqua: 800_000, montant: 9_750 },
  { jusqua: 900_000, montant: 11_050 },
  { jusqua: 1_000_000, montant: 12_350 },
  { jusqua: Infinity, montant: 13_000 },
];

// Taxe de développement local, sur le salaire de base mensuel
export const TDL: Tranche[] = [
  { jusqua: 62_000, montant: 0 },
  { jusqua: 75_000, montant: 250 },
  { jusqua: 100_000, montant: 500 },
  { jusqua: 125_000, montant: 750 },
  { jusqua: 150_000, montant: 1_000 },
  { jusqua: 200_000, montant: 1_250 },
  { jusqua: 250_000, montant: 1_500 },
  { jusqua: 300_000, montant: 2_000 },
  { jusqua: Infinity, montant: 2_500 },
];

export interface EntreePaie {
  salaireBase: number;
  primes: number; // primes et heures supplémentaires, imposables
  indemnites: number; // indemnités non imposables (transport, représentation…)
  tauxPrestationsFamiliales: number;
  tauxAccidentsTravail: number;
}

export interface CalculPaie {
  salaireBase: number;
  primes: number;
  indemnites: number;
  brutTaxable: number;
  brutTotal: number;
  baseCnps: number;
  salarie: {
    cnps: number;
    irpp: number;
    cac: number;
    cfc: number;
    rav: number;
    tdl: number;
    total: number;
  };
  employeur: {
    pension: number;
    prestationsFamiliales: number;
    accidentsTravail: number;
    cfc: number;
    fne: number;
    total: number;
  };
  taux: { prestationsFamiliales: number; accidentsTravail: number };
  netImposableAnnuel: number;
  netAPayer: number;
  coutTotal: number;
}

const pourcent = (base: number, taux: number) =>
  Math.round((base * taux) / 100);

function lireTranche(grille: Tranche[], base: number): number {
  return (grille.find((t) => base <= t.jusqua) ?? grille[grille.length - 1])
    .montant;
}

// IRPP annuel par tranches successives
function irppAnnuel(netImposable: number): number {
  let reste = netImposable;
  let bas = 0;
  let impot = 0;
  for (const t of IRPP.bareme) {
    if (reste <= 0) break;
    const largeur = Math.min(reste, t.jusqua - bas);
    impot += (largeur * t.taux) / 100;
    reste -= largeur;
    bas = t.jusqua;
  }
  return impot;
}

export function calculerPaie(e: EntreePaie): CalculPaie {
  const brutTaxable = e.salaireBase + e.primes;
  const brutTotal = brutTaxable + e.indemnites;
  const baseCnps = Math.min(brutTaxable, CNPS.plafondMensuel);

  const cnps = pourcent(baseCnps, CNPS.pensionSalarie);
  let netImposableAnnuel = 0;
  let irpp = 0;
  if (brutTaxable >= IRPP.seuilMensuel) {
    const annuel = brutTaxable * 12;
    const frais = Math.min(
      (annuel * IRPP.fraisProfessionnels) / 100,
      IRPP.plafondFraisProfessionnels,
    );
    netImposableAnnuel = Math.max(
      Math.floor((annuel - frais - cnps * 12 - IRPP.abattementAnnuel) / 1000) *
        1000,
      0,
    );
    irpp = Math.round(irppAnnuel(netImposableAnnuel) / 12);
  }
  const cac = pourcent(irpp, IRPP.cac);
  const cfc = pourcent(brutTaxable, CFC.salarie);
  const rav = lireTranche(RAV, brutTaxable);
  const tdl = lireTranche(TDL, e.salaireBase);
  const totalSalarie = cnps + irpp + cac + cfc + rav + tdl;

  const pension = pourcent(baseCnps, CNPS.pensionEmployeur);
  const prestationsFamiliales = pourcent(baseCnps, e.tauxPrestationsFamiliales);
  const accidentsTravail = pourcent(brutTaxable, e.tauxAccidentsTravail);
  const cfcEmployeur = pourcent(brutTaxable, CFC.employeur);
  const fne = pourcent(brutTaxable, FNE.employeur);
  const totalEmployeur =
    pension + prestationsFamiliales + accidentsTravail + cfcEmployeur + fne;

  return {
    salaireBase: e.salaireBase,
    primes: e.primes,
    indemnites: e.indemnites,
    brutTaxable,
    brutTotal,
    baseCnps,
    salarie: { cnps, irpp, cac, cfc, rav, tdl, total: totalSalarie },
    employeur: {
      pension,
      prestationsFamiliales,
      accidentsTravail,
      cfc: cfcEmployeur,
      fne,
      total: totalEmployeur,
    },
    taux: {
      prestationsFamiliales: e.tauxPrestationsFamiliales,
      accidentsTravail: e.tauxAccidentsTravail,
    },
    netImposableAnnuel,
    netAPayer: brutTotal - totalSalarie,
    coutTotal: brutTotal + totalEmployeur,
  };
}

// Écriture de paie : charges (661, 664, 641) contre CNPS (431), État (447) et salarié (422)
export function lignesEcriturePaie(
  c: CalculPaie,
  salarie: string,
): {
  compte: string;
  libelle: string;
  tiers?: string;
  debit: number;
  credit: number;
}[] {
  const cnpsEmployeur =
    c.employeur.pension +
    c.employeur.prestationsFamiliales +
    c.employeur.accidentsTravail;
  const taxesEmployeur = c.employeur.cfc + c.employeur.fne;
  const impotsSalarie = c.salarie.total - c.salarie.cnps;
  const lignes = [
    { compte: '661', libelle: 'Salaire brut', debit: c.brutTotal, credit: 0 },
    {
      compte: '664',
      libelle: 'Charges sociales patronales',
      debit: cnpsEmployeur,
      credit: 0,
    },
    {
      compte: '641',
      libelle: 'CFC et FNE patronaux',
      debit: taxesEmployeur,
      credit: 0,
    },
    {
      compte: '431',
      libelle: 'Cotisations CNPS',
      debit: 0,
      credit: c.salarie.cnps + cnpsEmployeur,
    },
    {
      compte: '447',
      libelle: 'Impôts retenus et taxes sur salaires',
      debit: 0,
      credit: impotsSalarie + taxesEmployeur,
    },
    {
      compte: '422',
      libelle: 'Net à payer',
      tiers: salarie,
      debit: 0,
      credit: c.netAPayer,
    },
  ];
  return lignes.filter((l) => l.debit > 0 || l.credit > 0);
}
