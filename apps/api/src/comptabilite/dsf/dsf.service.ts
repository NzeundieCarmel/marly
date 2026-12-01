import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import type { ChargeJeton } from '../../auth/auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  EtatsFinanciersService,
  type EtatsFinanciers,
} from '../etats-financiers.service';
import { Classeur } from './classeur';

// Modèle Excel DGI de la DSF, système normal (version du 09/03/2021)
const MODELE = join(process.cwd(), 'modeles', 'dsf-systeme-normal.xlsx');
const BILAN = 'BILAN PAYSAGE';
const RESULTAT = 'COMPTE DE RESULTAT';
const GARDE = 'PAGE DE GARDE';
const FICHE_R1 = 'Fiche R1';

// Ligne de chaque poste dans le modèle ; le code de la colonne de gauche est vérifié
// avant d'écrire, pour ne jamais placer un montant sur la mauvaise ligne
const LIGNES_ACTIF: Record<string, number> = {
  AD: 12,
  AE: 13,
  AF: 14,
  AG: 15,
  AH: 16,
  AI: 17,
  AJ: 18,
  AK: 19,
  AL: 20,
  AM: 21,
  AN: 22,
  AP: 23,
  AQ: 24,
  AR: 25,
  AS: 26,
  AZ: 27,
  BA: 28,
  BB: 29,
  BH: 31,
  BI: 32,
  BJ: 33,
  BK: 34,
  BQ: 35,
  BR: 36,
  BS: 37,
  BT: 38,
  BU: 39,
  BZ: 40,
};
const LIGNES_PASSIF: Record<string, { ligne: number; code?: string }> = {
  CA: { ligne: 12 },
  CB: { ligne: 13 },
  CD: { ligne: 14 },
  CE: { ligne: 15 },
  CF: { ligne: 16 },
  CG: { ligne: 17 },
  CH: { ligne: 18 },
  CJ: { ligne: 19 },
  CL: { ligne: 20 },
  CM: { ligne: 21 },
  CP: { ligne: 22 },
  DA: { ligne: 23 },
  DB: { ligne: 24 },
  DC: { ligne: 25 },
  DD: { ligne: 26 },
  DF: { ligne: 27 },
  DH: { ligne: 28 },
  DI: { ligne: 29 },
  DJ: { ligne: 30 },
  DK: { ligne: 31 },
  DM: { ligne: 32 },
  DN: { ligne: 33 },
  DP: { ligne: 34 },
  DQ: { ligne: 36 },
  DR: { ligne: 37 },
  DT: { ligne: 38 },
  DV: { ligne: 39, code: 'DY' },
  DZ: { ligne: 40 },
};
const LIGNES_RESULTAT: Record<string, number> = {
  TA: 11,
  RA: 12,
  RB: 13,
  XA: 14,
  TB: 15,
  TC: 16,
  TD: 17,
  XB: 18,
  TE: 19,
  TF: 20,
  TG: 21,
  TH: 22,
  TI: 23,
  RC: 24,
  RD: 25,
  RE: 26,
  RF: 27,
  RG: 28,
  RH: 29,
  RI: 30,
  RJ: 31,
  XC: 32,
  RK: 33,
  XD: 34,
  TJ: 35,
  RL: 36,
  XE: 37,
  TK: 38,
  TL: 39,
  TM: 40,
  RM: 41,
  RN: 42,
  XF: 43,
  XG: 44,
  TN: 45,
  TO: 46,
  RO: 47,
  RP: 48,
  XH: 49,
  RQ: 50,
  RS: 51,
  XI: 52,
};

export interface FichierDsf {
  nom: string;
  contenu: Buffer;
}

@Injectable()
export class DsfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly etats: EtatsFinanciersService,
  ) {}

  async generer(
    dossierId: string,
    utilisateur: ChargeJeton,
    annee: number,
  ): Promise<FichierDsf> {
    const etats = await this.etats.lire(dossierId, utilisateur, annee);
    const dossier = await this.prisma.dossier.findUniqueOrThrow({
      where: { id: dossierId },
      select: { raisonSociale: true, niu: true },
    });
    if (!dossier.niu) {
      throw new ConflictException(
        'Renseignez le NIU du client avant de générer la DSF',
      );
    }
    const bloquants = etats.coherences.filter((c) => c.gravite === 'BLOQUANT');
    if (bloquants.length > 0) {
      throw new ConflictException(
        `Corrigez d'abord les incohérences des états financiers : ${bloquants.map((c) => c.titre).join(', ')}`,
      );
    }

    let modele: Buffer;
    try {
      modele = await readFile(MODELE);
    } catch {
      throw new InternalServerErrorException(
        'Le modèle Excel de la DSF est introuvable sur le serveur',
      );
    }
    const classeur = new Classeur(modele);
    this.verifierModele(classeur);
    this.remplir(classeur, etats, dossier.raisonSociale, dossier.niu);

    const nom = `DSF-${annee}-${dossier.raisonSociale}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9-]+/g, '-')
      .replace(/-+$/g, '');
    return { nom: `${nom}.xlsx`, contenu: classeur.enregistrer() };
  }

  // Le modèle doit être celui dont les lignes sont connues : sinon on s'arrête
  private verifierModele(classeur: Classeur) {
    const ecarts: string[] = [];
    const verifier = (feuille: string, cellule: string, attendu: string) => {
      const lu = classeur.lire(feuille, cellule).trim();
      if (lu !== attendu)
        ecarts.push(
          `${feuille} ${cellule} : « ${lu} » au lieu de « ${attendu} »`,
        );
    };
    for (const [code, ligne] of Object.entries(LIGNES_ACTIF))
      verifier(BILAN, `A${ligne}`, code);
    for (const [code, { ligne, code: attendu }] of Object.entries(
      LIGNES_PASSIF,
    )) {
      verifier(BILAN, `H${ligne}`, attendu ?? code);
    }
    for (const [code, ligne] of Object.entries(LIGNES_RESULTAT))
      verifier(RESULTAT, `A${ligne}`, code);
    if (ecarts.length > 0) {
      throw new InternalServerErrorException(
        `Le modèle Excel de la DSF ne correspond pas à la version attendue (${ecarts.slice(0, 3).join(' ; ')})`,
      );
    }
  }

  private remplir(
    classeur: Classeur,
    etats: EtatsFinanciers,
    raisonSociale: string,
    niu: string,
  ) {
    const annee = etats.annee;
    const fin = `31/12/${annee}`;

    // Identification
    for (const feuille of [BILAN, RESULTAT]) {
      classeur.ecrire(feuille, 'A4', `Désignation entité : ${raisonSociale}`);
      classeur.ecrire(feuille, 'A5', `Numéro d’identification : ${niu}`);
    }
    classeur.ecrire(BILAN, 'A6', `BILAN AU 31 DECEMBRE ${annee}`);
    classeur.ecrire(
      RESULTAT,
      'A6',
      `COMPTE DE RESULTAT AU 31 DECEMBRE ${annee}`,
    );
    classeur.ecrire(BILAN, 'D8', `EXERCICE au ${fin}`);
    classeur.ecrire(BILAN, 'G8', `EXERCICE au 31/12/${annee - 1}`);
    classeur.ecrire(BILAN, 'K8', `EXERCICE au ${fin}`);
    classeur.ecrire(BILAN, 'L8', `EXERCICE au 31/12/${annee - 1}`);
    classeur.ecrire(RESULTAT, 'E8', `EXERCICE AU\n${fin}`);
    classeur.ecrire(RESULTAT, 'F8', `EXERCICE AU\n31/12/${annee - 1}`);
    classeur.ecrire(GARDE, 'C20', fin);
    classeur.ecrire(GARDE, 'A25', `DENOMINATION SOCIALE: ${raisonSociale}`);
    classeur.ecrire(GARDE, 'A33', `N° D'IDENTIFICATION FISCALE: ${niu}`);
    classeur.ecrire(
      FICHE_R1,
      'A5',
      `Désignation sociale de l'entreprise : ${raisonSociale}`,
    );
    classeur.ecrire(FICHE_R1, 'A7', `N° d'identification fiscal : ${niu}`);
    classeur.ecrire(FICHE_R1, 'E9', `DU : 01/01/${annee} AU : ${fin}`);

    // Bilan : brut, amortissements, net de l'exercice, net de l'exercice précédent
    for (const l of etats.actif) {
      const ligne = LIGNES_ACTIF[l.ref];
      if (!ligne) continue;
      classeur.ecrire(BILAN, `D${ligne}`, l.brut);
      classeur.ecrire(BILAN, `E${ligne}`, l.amort);
      classeur.ecrire(BILAN, `F${ligne}`, l.net);
      classeur.ecrire(BILAN, `G${ligne}`, l.netN1);
    }
    for (const l of etats.passif) {
      const place = LIGNES_PASSIF[l.ref];
      if (!place) continue;
      classeur.ecrire(BILAN, `K${place.ligne}`, l.montant);
      classeur.ecrire(BILAN, `L${place.ligne}`, l.montantN1);
    }

    // Compte de résultat : comme sur la liasse, les charges sont en positif
    // (colonne « - ») et les soldes intermédiaires gardent leur signe
    for (const l of etats.resultat) {
      const ligne = LIGNES_RESULTAT[l.ref];
      if (!ligne) continue;
      const signe = l.ref.startsWith('R') ? -1 : 1;
      classeur.ecrire(RESULTAT, `E${ligne}`, signe * l.montant || 0);
      classeur.ecrire(RESULTAT, `F${ligne}`, signe * l.montantN1 || 0);
    }
  }
}
