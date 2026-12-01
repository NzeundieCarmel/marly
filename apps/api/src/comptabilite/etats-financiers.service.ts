import { Injectable, NotFoundException } from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { DossiersService } from '../dossiers/dossiers.service';
import { PrismaService } from '../prisma/prisma.service';
import type { Gravite } from './revision.service';

// Une ligne du bilan actif : brut, amortissements et dépréciations, net
export interface LigneActif {
  ref: string;
  libelle: string;
  total: boolean;
  brut: number;
  amort: number;
  net: number;
  netN1: number;
}

// Une ligne du passif ou du compte de résultat
export interface LigneEtat {
  ref: string;
  libelle: string;
  total: boolean;
  montant: number;
  montantN1: number;
}

export interface Coherence {
  code: string;
  titre: string;
  resultat: string;
  gravite: Gravite;
}

export interface EtatsFinanciers {
  annee: number;
  ecritures: number;
  avecN1: boolean;
  actif: LigneActif[];
  passif: LigneEtat[];
  resultat: LigneEtat[];
  coherences: Coherence[];
}

type Soldes = Map<string, number>;
type Montants = Record<string, number>;

const montant = new Intl.NumberFormat('fr-FR');
const fcfa = (n: number) =>
  `${montant.format(n).replace(/[\u00a0\u202f]/g, ' ')} FCFA`;

// Bilan SYSCOHADA révisé (système normal)
const ACTIF: [string, string][] = [
  ['AD', 'IMMOBILISATIONS INCORPORELLES'],
  ['AE', 'Frais de développement et de prospection'],
  ['AF', 'Brevets, licences, logiciels et droits similaires'],
  ['AG', 'Fonds commercial et droit au bail'],
  ['AH', 'Autres immobilisations incorporelles'],
  ['AI', 'IMMOBILISATIONS CORPORELLES'],
  ['AJ', 'Terrains'],
  ['AK', 'Bâtiments'],
  ['AL', 'Aménagements, agencements et installations'],
  ['AM', 'Matériel, mobilier et actifs biologiques'],
  ['AN', 'Matériel de transport'],
  ['AP', 'Avances et acomptes versés sur immobilisations'],
  ['AQ', 'IMMOBILISATIONS FINANCIÈRES'],
  ['AR', 'Titres de participation'],
  ['AS', 'Autres immobilisations financières'],
  ['AZ', 'TOTAL ACTIF IMMOBILISÉ'],
  ['BA', 'Actif circulant HAO'],
  ['BB', 'Stocks et encours'],
  ['BG', 'Créances et emplois assimilés'],
  ['BH', 'Fournisseurs, avances versées'],
  ['BI', 'Clients'],
  ['BJ', 'Autres créances'],
  ['BK', 'TOTAL ACTIF CIRCULANT'],
  ['BQ', 'Titres de placement'],
  ['BR', 'Valeurs à encaisser'],
  ['BS', 'Banques, chèques postaux, caisse et assimilés'],
  ['BT', 'TOTAL TRÉSORERIE-ACTIF'],
  ['BU', 'Écart de conversion-Actif'],
  ['BZ', 'TOTAL GÉNÉRAL'],
];
const INCORPORELLES = ['AE', 'AF', 'AG', 'AH'];
const CORPORELLES = ['AJ', 'AK', 'AL', 'AM', 'AN'];
const FINANCIERES_ACTIF = ['AR', 'AS'];
const IMMOBILISE = [
  ...INCORPORELLES,
  ...CORPORELLES,
  'AP',
  ...FINANCIERES_ACTIF,
];
const TOTAUX_ACTIF: Record<string, string[]> = {
  AD: INCORPORELLES,
  AI: CORPORELLES,
  AQ: FINANCIERES_ACTIF,
  AZ: IMMOBILISE,
  BG: ['BH', 'BI', 'BJ'],
  BK: ['BA', 'BB', 'BH', 'BI', 'BJ'],
  BT: ['BQ', 'BR', 'BS'],
  BZ: [...IMMOBILISE, 'BA', 'BB', 'BH', 'BI', 'BJ', 'BQ', 'BR', 'BS', 'BU'],
};

const PASSIF: [string, string][] = [
  ['CA', 'Capital'],
  ['CB', 'Apporteurs capital non appelé (−)'],
  ['CD', 'Primes liées au capital social'],
  ['CE', 'Écarts de réévaluation'],
  ['CF', 'Réserves indisponibles'],
  ['CG', 'Réserves libres'],
  ['CH', 'Report à nouveau (+ ou −)'],
  ['CJ', 'Résultat net de l’exercice (bénéfice + ou perte −)'],
  ['CL', 'Subventions d’investissement'],
  ['CM', 'Provisions réglementées'],
  ['CP', 'TOTAL CAPITAUX PROPRES ET RESSOURCES ASSIMILÉES'],
  ['DA', 'Emprunts et dettes financières diverses'],
  ['DB', 'Dettes de location-acquisition'],
  ['DC', 'Provisions pour risques et charges'],
  ['DD', 'TOTAL DETTES FINANCIÈRES ET RESSOURCES ASSIMILÉES'],
  ['DF', 'TOTAL RESSOURCES STABLES'],
  ['DH', 'Dettes circulantes HAO'],
  ['DI', 'Clients, avances reçues'],
  ['DJ', 'Fournisseurs d’exploitation'],
  ['DK', 'Dettes fiscales et sociales'],
  ['DM', 'Autres dettes'],
  ['DN', 'Provisions pour risques à court terme'],
  ['DP', 'TOTAL PASSIF CIRCULANT'],
  ['DQ', 'Banques, crédits d’escompte'],
  ['DR', 'Banques, établissements financiers et crédits de trésorerie'],
  ['DT', 'TOTAL TRÉSORERIE-PASSIF'],
  ['DV', 'Écart de conversion-Passif'],
  ['DZ', 'TOTAL GÉNÉRAL'],
];
const CAPITAUX = ['CA', 'CB', 'CD', 'CE', 'CF', 'CG', 'CH', 'CJ', 'CL', 'CM'];
const FINANCIERES = ['DA', 'DB', 'DC'];
const CIRCULANT = ['DH', 'DI', 'DJ', 'DK', 'DM', 'DN'];
const TRESORERIE = ['DQ', 'DR'];
const TOTAUX_PASSIF: Record<string, string[]> = {
  CP: CAPITAUX,
  DD: FINANCIERES,
  DF: [...CAPITAUX, ...FINANCIERES],
  DP: CIRCULANT,
  DT: TRESORERIE,
  DZ: [...CAPITAUX, ...FINANCIERES, ...CIRCULANT, ...TRESORERIE, 'DV'],
};

// Compte de résultat SYSCOHADA révisé : les produits sont positifs, les charges négatives
const RESULTAT: [string, string][] = [
  ['TA', 'Ventes de marchandises'],
  ['RA', 'Achats de marchandises'],
  ['RB', 'Variation de stocks de marchandises'],
  ['XA', 'MARGE COMMERCIALE'],
  ['TB', 'Ventes de produits fabriqués'],
  ['TC', 'Travaux, services vendus'],
  ['TD', 'Produits accessoires'],
  ['XB', 'CHIFFRE D’AFFAIRES'],
  ['TE', 'Production stockée (ou déstockage)'],
  ['TF', 'Production immobilisée'],
  ['TG', 'Subventions d’exploitation'],
  ['TH', 'Autres produits'],
  ['TI', 'Transferts de charges d’exploitation'],
  ['RC', 'Achats de matières premières et fournitures liées'],
  ['RD', 'Variation de stocks de matières premières'],
  ['RE', 'Autres achats'],
  ['RF', 'Variation de stocks d’autres approvisionnements'],
  ['RG', 'Transports'],
  ['RH', 'Services extérieurs'],
  ['RI', 'Impôts et taxes'],
  ['RJ', 'Autres charges'],
  ['XC', 'VALEUR AJOUTÉE'],
  ['RK', 'Charges de personnel'],
  ['XD', 'EXCÉDENT BRUT D’EXPLOITATION'],
  ['TJ', 'Reprises d’amortissements, provisions et dépréciations'],
  ['RL', 'Dotations aux amortissements, provisions et dépréciations'],
  ['XE', 'RÉSULTAT D’EXPLOITATION'],
  ['TK', 'Revenus financiers et assimilés'],
  ['TL', 'Reprises de provisions et dépréciations financières'],
  ['TM', 'Transferts de charges financières'],
  ['RM', 'Frais financiers et charges assimilées'],
  ['RN', 'Dotations aux provisions et dépréciations financières'],
  ['XF', 'RÉSULTAT FINANCIER'],
  ['XG', 'RÉSULTAT DES ACTIVITÉS ORDINAIRES'],
  ['TN', 'Produits des cessions d’immobilisations'],
  ['TO', 'Autres produits HAO'],
  ['RO', 'Valeurs comptables des cessions d’immobilisations'],
  ['RP', 'Autres charges HAO'],
  ['XH', 'RÉSULTAT HORS ACTIVITÉS ORDINAIRES'],
  ['RQ', 'Participation des travailleurs'],
  ['RS', 'Impôts sur le résultat'],
  ['XI', 'RÉSULTAT NET'],
];
const TOTAUX_RESULTAT: Record<string, string[]> = {
  XA: ['TA', 'RA', 'RB'],
  XB: ['TA', 'TB', 'TC', 'TD'],
  XC: [
    'TA',
    'TB',
    'TC',
    'TD',
    'RA',
    'RB',
    'TE',
    'TF',
    'TG',
    'TH',
    'TI',
    'RC',
    'RD',
    'RE',
    'RF',
    'RG',
    'RH',
    'RI',
    'RJ',
  ],
};
TOTAUX_RESULTAT.XD = [...TOTAUX_RESULTAT.XC, 'RK'];
TOTAUX_RESULTAT.XE = [...TOTAUX_RESULTAT.XD, 'TJ', 'RL'];
TOTAUX_RESULTAT.XF = ['TK', 'TL', 'TM', 'RM', 'RN'];
TOTAUX_RESULTAT.XG = [...TOTAUX_RESULTAT.XE, ...TOTAUX_RESULTAT.XF];
TOTAUX_RESULTAT.XH = ['TN', 'TO', 'RO', 'RP'];
TOTAUX_RESULTAT.XI = [...TOTAUX_RESULTAT.XG, ...TOTAUX_RESULTAT.XH, 'RQ', 'RS'];

const commence = (compte: string, ...prefixes: string[]) =>
  prefixes.some((p) => compte.startsWith(p));

// Poste du bilan d'une immobilisation (compte 2x) ; ses amortissements (28x)
// et dépréciations (29x) suivent le compte d'origine : 2845 → 245, 2913 → 213
function posteImmobilisation(compte: string): string {
  if (commence(compte, '211')) return 'AE';
  if (commence(compte, '212', '213', '214')) return 'AF';
  if (commence(compte, '215', '216')) return 'AG';
  if (commence(compte, '20', '21')) return 'AH';
  if (commence(compte, '22')) return 'AJ';
  if (commence(compte, '234', '235', '238')) return 'AL';
  if (commence(compte, '23')) return 'AK';
  if (commence(compte, '245')) return 'AN';
  if (commence(compte, '25')) return 'AP';
  if (commence(compte, '26')) return 'AR';
  if (commence(compte, '27')) return 'AS';
  return 'AM';
}

type Place =
  | { cote: 'ACTIF'; ref: string; amort: boolean }
  | { cote: 'PASSIF'; ref: string }
  | null;

// Place d'un compte de bilan (classes 1 à 5) selon son solde (débit − crédit)
function placer(compte: string, s: number): Place {
  const actif = (ref: string, amort = false): Place => ({
    cote: 'ACTIF',
    ref,
    amort,
  });
  const passif = (ref: string): Place => ({ cote: 'PASSIF', ref });
  switch (compte[0]) {
    case '1':
      if (commence(compte, '109')) return passif('CB');
      if (commence(compte, '105')) return passif('CD');
      if (commence(compte, '106')) return passif('CE');
      if (commence(compte, '10')) return passif('CA');
      if (commence(compte, '111', '112', '113')) return passif('CF');
      if (commence(compte, '11')) return passif('CG');
      if (commence(compte, '12')) return passif('CH');
      if (commence(compte, '13')) return passif('CJ');
      if (commence(compte, '14')) return passif('CL');
      if (commence(compte, '15')) return passif('CM');
      if (commence(compte, '16', '18')) return passif('DA');
      if (commence(compte, '17')) return passif('DB');
      if (commence(compte, '19')) return passif('DC');
      return null;
    case '2':
      if (commence(compte, '28', '29')) {
        return actif(posteImmobilisation(`2${compte.slice(2)}`), true);
      }
      return actif(posteImmobilisation(compte));
    case '3':
      return actif('BB', commence(compte, '39'));
    case '4':
      if (commence(compte, '478')) return actif('BU');
      if (commence(compte, '479')) return passif('DV');
      if (commence(compte, '490')) return actif('BH', true);
      if (commence(compte, '491')) return actif('BI', true);
      if (commence(compte, '498')) return actif('BA', true);
      if (commence(compte, '499')) return passif('DN');
      if (commence(compte, '49')) return actif('BJ', true);
      if (commence(compte, '485', '488')) return actif('BA');
      if (commence(compte, '48')) return s >= 0 ? actif('BA') : passif('DH');
      if (commence(compte, '419')) return s > 0 ? actif('BI') : passif('DI');
      if (commence(compte, '41')) return s >= 0 ? actif('BI') : passif('DI');
      if (commence(compte, '40')) return s > 0 ? actif('BH') : passif('DJ');
      if (commence(compte, '42', '43', '44'))
        return s > 0 ? actif('BJ') : passif('DK');
      return s > 0 ? actif('BJ') : passif('DM');
    case '5':
      if (commence(compte, '590')) return actif('BQ', true);
      if (commence(compte, '591')) return actif('BR', true);
      if (commence(compte, '599')) return passif('DN');
      if (commence(compte, '59')) return actif('BS', true);
      if (commence(compte, '50')) return actif('BQ');
      if (commence(compte, '51')) return actif('BR');
      if (commence(compte, '564', '565')) return passif('DQ');
      if (commence(compte, '56')) return passif('DR');
      return s >= 0 ? actif('BS') : passif('DR');
    default:
      return null;
  }
}

// Ligne du compte de résultat d'un compte de gestion (classes 6, 7 et 8)
function ligneResultat(compte: string): string | null {
  switch (compte[0]) {
    case '6':
      if (commence(compte, '601')) return 'RA';
      if (commence(compte, '6031')) return 'RB';
      if (commence(compte, '6032')) return 'RD';
      if (commence(compte, '6033')) return 'RF';
      if (commence(compte, '603')) return 'RB';
      if (commence(compte, '602')) return 'RC';
      if (commence(compte, '60')) return 'RE';
      if (commence(compte, '61')) return 'RG';
      if (commence(compte, '62', '63')) return 'RH';
      if (commence(compte, '64')) return 'RI';
      if (commence(compte, '66')) return 'RK';
      if (commence(compte, '67')) return 'RM';
      if (commence(compte, '687', '697')) return 'RN';
      if (commence(compte, '68', '69')) return 'RL';
      return 'RJ';
    case '7':
      if (commence(compte, '701')) return 'TA';
      if (commence(compte, '702', '703', '704')) return 'TB';
      if (commence(compte, '707')) return 'TD';
      if (commence(compte, '70')) return 'TC';
      if (commence(compte, '71')) return 'TG';
      if (commence(compte, '72')) return 'TF';
      if (commence(compte, '73')) return 'TE';
      if (commence(compte, '77')) return 'TK';
      if (commence(compte, '787')) return 'TM';
      if (commence(compte, '78')) return 'TI';
      if (commence(compte, '797')) return 'TL';
      if (commence(compte, '79')) return 'TJ';
      return 'TH';
    case '8':
      if (commence(compte, '81')) return 'RO';
      if (commence(compte, '82')) return 'TN';
      if (commence(compte, '83', '85')) return 'RP';
      if (commence(compte, '87')) return 'RQ';
      if (commence(compte, '89')) return 'RS';
      return 'TO';
    default:
      return null;
  }
}

const estGestion = (compte: string) => commence(compte, '6', '7', '8');
const somme = (m: Montants, refs: string[]) =>
  refs.reduce((t, r) => t + (m[r] ?? 0), 0);

interface Calcul {
  brut: Montants;
  amort: Montants;
  passif: Montants;
  resultat: Montants;
  totalDebit: number;
  totalCredit: number;
  nonClasses: string[];
  anterieurs: number;
  solde13: number;
  caisse: number;
}

// États d'une année à partir des soldes cumulés avant l'exercice et des soldes de l'exercice
function calculer(
  avant: Soldes,
  pendant: Soldes,
  totalDebit: number,
  totalCredit: number,
): Calcul {
  const brut: Montants = {};
  const amort: Montants = {};
  const passif: Montants = {};
  const resultat: Montants = {};
  const nonClasses: string[] = [];
  const ajouter = (m: Montants, ref: string, v: number) => {
    m[ref] = (m[ref] ?? 0) + v;
  };

  // Résultat de l'exercice : les seuls mouvements de gestion de l'année
  for (const [compte, s] of pendant) {
    if (!estGestion(compte) || s === 0) continue;
    const ref = ligneResultat(compte);
    if (ref) ajouter(resultat, ref, -s);
  }

  // Bilan : soldes cumulés à la clôture
  const fin = new Map(avant);
  for (const [compte, s] of pendant)
    fin.set(compte, (fin.get(compte) ?? 0) + s);
  // Les résultats des exercices précédents jamais affectés vont au report à nouveau
  let anterieurs = 0;
  for (const [compte, s] of avant) {
    if (estGestion(compte)) anterieurs -= s;
  }
  let solde13 = 0;
  let caisse = 0;
  for (const [compte, s] of fin) {
    if (s === 0 || estGestion(compte)) continue;
    if (commence(compte, '13')) solde13 -= s;
    if (commence(compte, '57')) caisse += s;
    const place = placer(compte, s);
    if (!place) {
      nonClasses.push(compte);
      continue;
    }
    if (place.cote === 'PASSIF') ajouter(passif, place.ref, -s);
    else if (place.amort) ajouter(amort, place.ref, -s);
    else ajouter(brut, place.ref, s);
  }
  ajouter(passif, 'CH', anterieurs);
  // Comptes hors classes 1 à 8 : gardés au passif pour que l'égalité reste vérifiable
  const horsPlan = nonClasses.reduce((t, c) => t - (fin.get(c) ?? 0), 0);
  ajouter(passif, 'DM', horsPlan);
  ajouter(passif, 'CJ', somme(resultat, TOTAUX_RESULTAT.XI));

  return {
    brut,
    amort,
    passif,
    resultat,
    totalDebit,
    totalCredit,
    nonClasses,
    anterieurs,
    solde13,
    caisse,
  };
}

@Injectable()
export class EtatsFinanciersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossiersService,
  ) {}

  private async soldes(dossierId: string, date: { gte?: Date; lt: Date }) {
    const lignes = await this.prisma.mouvementComptable.groupBy({
      by: ['compte'],
      where: { dossierId, date },
      _sum: { debit: true, credit: true },
    });
    const soldes: Soldes = new Map();
    let debit = 0;
    let credit = 0;
    for (const l of lignes) {
      const d = l._sum.debit ?? 0;
      const c = l._sum.credit ?? 0;
      soldes.set(l.compte, d - c);
      debit += d;
      credit += c;
    }
    return { soldes, debit, credit };
  }

  // Bilan et compte de résultat SYSCOHADA de l'exercice, avec l'exercice précédent
  async lire(
    dossierId: string,
    utilisateur: ChargeJeton,
    annee: number,
  ): Promise<EtatsFinanciers> {
    try {
      await this.dossiers.verifierAcces(dossierId, utilisateur);
    } catch {
      throw new NotFoundException('Dossier introuvable');
    }
    const debutN1 = new Date(Date.UTC(annee - 1, 0, 1));
    const debut = new Date(Date.UTC(annee, 0, 1));
    const fin = new Date(Date.UTC(annee + 1, 0, 1));

    const [avantN1, pendantN1, pendantN, ecritures] = await Promise.all([
      this.soldes(dossierId, { lt: debutN1 }),
      this.soldes(dossierId, { gte: debutN1, lt: debut }),
      this.soldes(dossierId, { gte: debut, lt: fin }),
      this.prisma.ecritureComptable.count({
        where: { dossierId, date: { gte: debut, lt: fin } },
      }),
    ]);

    const avantN: Soldes = new Map(avantN1.soldes);
    for (const [c, s] of pendantN1.soldes)
      avantN.set(c, (avantN.get(c) ?? 0) + s);

    const n = calculer(
      avantN,
      pendantN.soldes,
      avantN1.debit + pendantN1.debit + pendantN.debit,
      avantN1.credit + pendantN1.credit + pendantN.credit,
    );
    const n1 = calculer(
      avantN1.soldes,
      pendantN1.soldes,
      avantN1.debit + pendantN1.debit,
      avantN1.credit + pendantN1.credit,
    );

    const actifNet = (c: Calcul, refs: string[]) =>
      somme(c.brut, refs) - somme(c.amort, refs);
    const actif: LigneActif[] = ACTIF.map(([ref, libelle]) => {
      const refs = TOTAUX_ACTIF[ref] ?? [ref];
      const brut = somme(n.brut, refs);
      const amort = somme(n.amort, refs);
      return {
        ref,
        libelle,
        total: ref in TOTAUX_ACTIF,
        brut,
        amort,
        net: brut - amort,
        netN1: actifNet(n1, refs),
      };
    });
    const passif: LigneEtat[] = PASSIF.map(([ref, libelle]) => {
      const refs = TOTAUX_PASSIF[ref] ?? [ref];
      return {
        ref,
        libelle,
        total: ref in TOTAUX_PASSIF,
        montant: somme(n.passif, refs),
        montantN1: somme(n1.passif, refs),
      };
    });
    const resultat: LigneEtat[] = RESULTAT.map(([ref, libelle]) => {
      const refs = TOTAUX_RESULTAT[ref] ?? [ref];
      return {
        ref,
        libelle,
        total: ref in TOTAUX_RESULTAT,
        montant: somme(n.resultat, refs),
        montantN1: somme(n1.resultat, refs),
      };
    });

    return {
      annee,
      ecritures,
      avecN1: avantN.size > 0,
      actif,
      passif,
      resultat,
      coherences: this.coherences(n, actif, passif, resultat),
    };
  }

  private coherences(
    n: Calcul,
    actif: LigneActif[],
    passif: LigneEtat[],
    resultat: LigneEtat[],
  ): Coherence[] {
    const ligne = <T extends { ref: string }>(lignes: T[], ref: string) =>
      lignes.find((l) => l.ref === ref) as T;
    const totalActif = ligne(actif, 'BZ').net;
    const totalPassif = ligne(passif, 'DZ').montant;
    const resultatNet = ligne(resultat, 'XI').montant;
    const resultatBilan = ligne(passif, 'CJ').montant;
    const capitaux = ligne(passif, 'CP').montant;
    const capital = ligne(passif, 'CA').montant + ligne(passif, 'CB').montant;
    const liste: Coherence[] = [];

    const equilibre = n.totalDebit === n.totalCredit;
    liste.push({
      code: 'BALANCE',
      titre: 'La balance est équilibrée',
      resultat: equilibre
        ? `Débit = crédit = ${fcfa(n.totalDebit)}`
        : `Écart de ${fcfa(Math.abs(n.totalDebit - n.totalCredit))}`,
      gravite: equilibre ? 'CONFORME' : 'BLOQUANT',
    });

    liste.push({
      code: 'ACTIF_PASSIF',
      titre: 'Total actif = total passif',
      resultat:
        totalActif === totalPassif
          ? `${fcfa(totalActif)} de chaque côté`
          : `Actif ${fcfa(totalActif)}, passif ${fcfa(totalPassif)} : écart de ${fcfa(Math.abs(totalActif - totalPassif))}`,
      gravite: totalActif === totalPassif ? 'CONFORME' : 'BLOQUANT',
    });

    liste.push({
      code: 'RESULTAT',
      titre: 'Le résultat du bilan est celui du compte de résultat',
      resultat:
        resultatBilan === resultatNet
          ? `${resultatNet >= 0 ? 'Bénéfice' : 'Perte'} de ${fcfa(Math.abs(resultatNet))}`
          : `Le compte 13 est mouvementé (${fcfa(n.solde13)}) : le résultat semble déjà affecté, vérifiez qu’il n’est pas compté deux fois`,
      gravite: resultatBilan === resultatNet ? 'CONFORME' : 'BLOQUANT',
    });

    liste.push({
      code: 'CLASSES',
      titre: 'Tous les comptes ont une place dans les états',
      resultat:
        n.nonClasses.length === 0
          ? 'Aucun compte hors plan'
          : `Comptes hors classes 1 à 8, mis en « Autres dettes » : ${n.nonClasses.slice(0, 10).join(', ')}`,
      gravite: n.nonClasses.length === 0 ? 'CONFORME' : 'A_REGARDER',
    });

    liste.push({
      code: 'CAISSE',
      titre: 'La caisse n’est pas créditrice à la clôture',
      resultat:
        n.caisse >= 0
          ? `Solde de caisse : ${fcfa(n.caisse)}`
          : `Caisse créditrice de ${fcfa(-n.caisse)}`,
      gravite: n.caisse >= 0 ? 'CONFORME' : 'BLOQUANT',
    });

    liste.push({
      code: 'REPORT',
      titre: 'Les résultats des exercices précédents sont affectés',
      resultat:
        n.anterieurs === 0
          ? 'Rien à affecter'
          : `${fcfa(Math.abs(n.anterieurs))} ${n.anterieurs >= 0 ? 'de bénéfices antérieurs' : 'de pertes antérieures'} sans écriture d’affectation, placés en report à nouveau`,
      gravite: n.anterieurs === 0 ? 'CONFORME' : 'A_REGARDER',
    });

    // OHADA, acte uniforme sur les sociétés commerciales (art. 664) : capitaux propres < moitié du capital
    if (capital > 0) {
      const sousMoitie = capitaux < capital / 2;
      liste.push({
        code: 'CAPITAUX',
        titre:
          'Les capitaux propres restent au moins égaux à la moitié du capital',
        resultat: sousMoitie
          ? `Capitaux propres de ${fcfa(capitaux)} pour un capital de ${fcfa(capital)} : les associés doivent décider de la suite de la société (dissolution anticipée ou non)`
          : `Capitaux propres de ${fcfa(capitaux)} pour un capital de ${fcfa(capital)}`,
        gravite: sousMoitie ? 'A_REGARDER' : 'CONFORME',
      });
    } else if (capitaux < 0) {
      liste.push({
        code: 'CAPITAUX',
        titre: 'Les capitaux propres sont positifs',
        resultat: `Capitaux propres négatifs : ${fcfa(capitaux)}`,
        gravite: 'A_REGARDER',
      });
    }

    return liste;
  }
}
