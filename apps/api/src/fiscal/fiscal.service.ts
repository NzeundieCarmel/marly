import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CentreImpots,
  Prisma,
  Regime,
  StatutDemande,
  StatutPiece,
  TypeObligation,
} from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  MarquerDeclareeDto,
  ParametresFiscauxDto,
} from './dto/fiscal.dto';

// Échéances légales (CGI) : le 15 du mois suivant pour les déclarations mensuelles ;
// DSF et solde de l'IS selon le centre de rattachement (art. 18) ; IGS au 15 avril
const JOUR_ECHEANCE = 15;
const MOIS_DSF: Record<CentreImpots, number> = { DGE: 3, CIME: 4, CDI: 5 };
const MOIS_IGS = 4;
// Nombre de mois passés relus pour signaler les déclarations en retard
const MOIS_RETARD = 3;

const NOMS_MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export type EtatObligation =
  'DECLAREE' | 'PRETE' | 'A_COMPLETER' | 'A_PREPARER' | 'EN_RETARD';

export interface DetailMensuel {
  tvaCollectee: number;
  tvaDeductible: number;
  tvaAReverser: number;
  creditTva: number;
  chiffreAffaires: number;
  tauxAcompte: number;
  acompte: number;
}

export interface Obligation {
  cle: string;
  dossierId: string;
  raisonSociale: string;
  regime: Regime;
  centreImpots: CentreImpots;
  tauxAcompte: number;
  type: TypeObligation;
  periode: string;
  libelle: string;
  echeance: string;
  montant: number | null;
  etat: EtatObligation;
  raison: string | null;
  declarationId: string | null;
  declareeLe: Date | null;
  detail: DetailMensuel | null;
}

export interface CalendrierFiscal {
  mois: string;
  libelleMois: string;
  aujourdhui: string;
  obligations: Obligation[];
  enRetard: Obligation[];
  resume: {
    total: number;
    declarees: number;
    pretes: number;
    aCompleter: number;
    enRetard: number;
  };
}

interface Mois {
  annee: number;
  mois: number; // 1 à 12
}

const deuxChiffres = (n: number) => String(n).padStart(2, '0');
const cleMois = (m: Mois) => `${m.annee}-${deuxChiffres(m.mois)}`;
const libelleMois = (m: Mois) => `${NOMS_MOIS[m.mois - 1]} ${m.annee}`;
const decaler = (m: Mois, n: number): Mois => {
  const index = m.annee * 12 + (m.mois - 1) + n;
  return { annee: Math.floor(index / 12), mois: (index % 12) + 1 };
};
const debutMois = (m: Mois) => new Date(Date.UTC(m.annee, m.mois - 1, 1));
const jourIso = (d: Date) => d.toISOString().slice(0, 10);

interface Totaux {
  tvaCollectee: number;
  tvaDeductible: number;
  chiffreAffaires: number;
  salaires: number;
  cnps: number;
  retenues: number;
}

interface DossierFiscal {
  id: string;
  raisonSociale: string;
  regime: Regime;
  centreImpots: CentreImpots;
  tauxAcompte: Prisma.Decimal;
  creeLe: Date;
}

@Injectable()
export class FiscalService {
  constructor(private readonly prisma: PrismaService) {}

  // Toutes les obligations des clients du cabinet dont l'échéance tombe dans le mois
  async calendrier(
    utilisateur: ChargeJeton,
    moisDemande?: string,
  ): Promise<CalendrierFiscal> {
    const maintenant = new Date();
    const courant: Mois = {
      annee: maintenant.getUTCFullYear(),
      mois: maintenant.getUTCMonth() + 1,
    };
    const lu = /^(\d{4})-(\d{2})$/.exec(moisDemande ?? '');
    const affiche: Mois =
      lu && Number(lu[2]) >= 1 && Number(lu[2]) <= 12
        ? { annee: Number(lu[1]), mois: Number(lu[2]) }
        : courant;
    const aujourdhui = jourIso(maintenant);

    const dossiers: DossierFiscal[] = await this.prisma.dossier.findMany({
      where: { cabinetId: utilisateur.cabinetId },
      select: {
        id: true,
        raisonSociale: true,
        regime: true,
        centreImpots: true,
        tauxAcompte: true,
        creeLe: true,
      },
      orderBy: { raisonSociale: 'asc' },
    });
    const ids = dossiers.map((d) => d.id);

    // Mois d'échéance relus : le mois affiché et les précédents (retards)
    const moisEcheance = Array.from({ length: MOIS_RETARD + 1 }, (_, i) =>
      decaler(affiche, -MOIS_RETARD + i),
    );
    const debut = debutMois(decaler(affiche, -MOIS_RETARD - 1));
    const fin = debutMois(affiche);

    const [mouvements, pieces, demandes, declarations] = await Promise.all([
      this.prisma.mouvementComptable.groupBy({
        by: ['dossierId', 'compte', 'date'],
        where: {
          dossierId: { in: ids },
          date: { gte: debut, lt: fin },
          OR: ['443', '445', '70', '66', '431', '447'].map((p) => ({
            compte: { startsWith: p },
          })),
          // Les écritures de liquidation de la TVA (444) ne comptent pas
          ecriture: { mouvements: { none: { compte: { startsWith: '444' } } } },
        },
        _sum: { debit: true, credit: true },
      }),
      this.prisma.piece.findMany({
        where: {
          dossierId: { in: ids },
          statut: { in: [StatutPiece.RECUE, StatutPiece.A_COMPLETER] },
          date: { gte: debut, lt: fin },
        },
        select: { dossierId: true, date: true },
      }),
      this.prisma.demandePiece.findMany({
        where: {
          dossierId: { in: ids },
          statut: StatutDemande.OUVERTE,
          // Demandes du mois, ou demandes automatiques rattachées à un mois déclaré
          OR: [{ creeLe: { gte: debut, lt: fin } }, { periode: { not: null } }],
        },
        select: { dossierId: true, creeLe: true, periode: true },
      }),
      this.prisma.declarationFiscale.findMany({
        where: { dossierId: { in: ids } },
        select: {
          id: true,
          dossierId: true,
          type: true,
          periode: true,
          declareeLe: true,
        },
      }),
    ]);

    // Totaux par dossier et par mois
    const totaux = new Map<string, Totaux>();
    const totauxDe = (dossierId: string, mois: string) => {
      const cle = `${dossierId}:${mois}`;
      let t = totaux.get(cle);
      if (!t) {
        t = {
          tvaCollectee: 0,
          tvaDeductible: 0,
          chiffreAffaires: 0,
          salaires: 0,
          cnps: 0,
          retenues: 0,
        };
        totaux.set(cle, t);
      }
      return t;
    };
    for (const m of mouvements) {
      const t = totauxDe(m.dossierId, jourIso(m.date).slice(0, 7));
      const debit = m._sum.debit ?? 0;
      const credit = m._sum.credit ?? 0;
      if (m.compte.startsWith('443')) t.tvaCollectee += credit - debit;
      else if (m.compte.startsWith('445')) t.tvaDeductible += debit - credit;
      else if (m.compte.startsWith('70')) t.chiffreAffaires += credit - debit;
      else if (m.compte.startsWith('66')) t.salaires += debit - credit;
      else if (m.compte.startsWith('431')) t.cnps += credit - debit;
      else if (m.compte.startsWith('447')) t.retenues += credit - debit;
    }

    const enAttente = new Map<string, number>();
    for (const p of pieces) {
      const cle = `${p.dossierId}:${jourIso(p.date).slice(0, 7)}`;
      enAttente.set(cle, (enAttente.get(cle) ?? 0) + 1);
    }
    for (const d of demandes) {
      const cle = `${d.dossierId}:${d.periode ?? jourIso(d.creeLe).slice(0, 7)}`;
      enAttente.set(cle, (enAttente.get(cle) ?? 0) + 1);
    }
    const declarees = new Map(
      declarations.map((d) => [`${d.dossierId}:${d.type}:${d.periode}`, d]),
    );

    const toutes: Obligation[] = [];
    for (const m of moisEcheance) {
      const periode = decaler(m, -1);
      const echeance = `${cleMois(m)}-${deuxChiffres(JOUR_ECHEANCE)}`;
      const periodeTerminee = jourIso(debutMois(m)) <= aujourdhui;
      for (const d of dossiers) {
        // Pas d'obligation avant l'arrivée du client dans Marly
        const arrivee = jourIso(d.creeLe).slice(0, 7);
        if (arrivee > cleMois(m)) continue;
        const mensuelle = arrivee <= cleMois(periode);
        const taux = Number(d.tauxAcompte);
        const t = totaux.get(`${d.id}:${cleMois(periode)}`);
        const nbAttente = enAttente.get(`${d.id}:${cleMois(periode)}`) ?? 0;
        const base = {
          dossierId: d.id,
          raisonSociale: d.raisonSociale,
          regime: d.regime,
          centreImpots: d.centreImpots,
          tauxAcompte: taux,
          echeance,
        };
        const ajouter = (
          type: TypeObligation,
          periodeObligation: string,
          libelle: string,
          montant: number | null,
          detail: DetailMensuel | null,
          etatOuvert: EtatObligation,
          raison: string | null,
        ) => {
          const declaree = declarees.get(
            `${d.id}:${type}:${periodeObligation}`,
          );
          let etat = etatOuvert;
          let motif = raison;
          if (declaree) {
            etat = 'DECLAREE';
            motif = null;
          } else if (echeance < aujourdhui) {
            etat = 'EN_RETARD';
            motif =
              'Échéance dépassée : pénalités et intérêts de retard possibles';
          }
          toutes.push({
            ...base,
            cle: `${d.id}:${type}:${periodeObligation}`,
            type,
            periode: periodeObligation,
            libelle,
            montant,
            etat,
            raison: motif,
            declarationId: declaree?.id ?? null,
            declareeLe: declaree?.declareeLe ?? null,
            detail,
          });
        };
        const ouvert = (): [EtatObligation, string | null] => {
          if (!periodeTerminee)
            return ['A_PREPARER', 'Le mois n’est pas terminé'];
          if (nbAttente > 0) {
            return [
              'A_COMPLETER',
              `${nbAttente} pièce${nbAttente > 1 ? 's' : ''} ou demande${nbAttente > 1 ? 's' : ''} en attente sur la période`,
            ];
          }
          return ['PRETE', null];
        };

        if (mensuelle && d.regime === Regime.REEL) {
          const collectee = t?.tvaCollectee ?? 0;
          const deductible = t?.tvaDeductible ?? 0;
          const ca = Math.max(t?.chiffreAffaires ?? 0, 0);
          const acompte = Math.round((ca * taux) / 100);
          const solde = collectee - deductible;
          const detail: DetailMensuel = {
            tvaCollectee: collectee,
            tvaDeductible: deductible,
            tvaAReverser: Math.max(solde, 0),
            creditTva: Math.max(-solde, 0),
            chiffreAffaires: ca,
            tauxAcompte: taux,
            acompte,
          };
          const [etat, raison] = ouvert();
          ajouter(
            TypeObligation.MENSUELLE,
            cleMois(periode),
            `Déclaration mensuelle · ${libelleMois(periode)}`,
            detail.tvaAReverser + acompte,
            detail,
            etat,
            raison,
          );
        }

        if (mensuelle && (t?.salaires ?? 0) > 0) {
          const [etat, raison] = ouvert();
          ajouter(
            TypeObligation.CNPS,
            cleMois(periode),
            `Salaires : CNPS et impôts retenus · ${libelleMois(periode)}`,
            (t?.cnps ?? 0) + (t?.retenues ?? 0) > 0
              ? (t?.cnps ?? 0) + (t?.retenues ?? 0)
              : null,
            null,
            etat,
            raison,
          );
        }

        if (d.regime === Regime.REEL && m.mois === MOIS_DSF[d.centreImpots]) {
          ajouter(
            TypeObligation.DSF,
            String(m.annee - 1),
            `DSF et solde de l’IS · exercice ${m.annee - 1}`,
            null,
            null,
            'A_PREPARER',
            'Contrôlez la révision et les états financiers avant le dépôt',
          );
        }

        if (d.regime === Regime.IGS && m.mois === MOIS_IGS) {
          ajouter(
            TypeObligation.IGS,
            String(m.annee),
            `Déclaration annuelle IGS ${m.annee}`,
            null,
            null,
            'A_PREPARER',
            'Vérifiez la classe d’IGS selon le chiffre d’affaires de l’année passée',
          );
        }
      }
    }

    const duMois = `${cleMois(affiche)}-`;
    const obligations = toutes.filter((o) => o.echeance.startsWith(duMois));
    const enRetard = toutes.filter(
      (o) => !o.echeance.startsWith(duMois) && o.etat === 'EN_RETARD',
    );
    const compter = (etat: EtatObligation) =>
      obligations.filter((o) => o.etat === etat).length;

    return {
      mois: cleMois(affiche),
      libelleMois: libelleMois(affiche),
      aujourdhui,
      obligations,
      enRetard,
      resume: {
        total: obligations.length,
        declarees: compter('DECLAREE'),
        pretes: compter('PRETE'),
        aCompleter: compter('A_COMPLETER'),
        enRetard: compter('EN_RETARD') + enRetard.length,
      },
    };
  }

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
  }

  async marquerDeclaree(utilisateur: ChargeJeton, dto: MarquerDeclareeDto) {
    await this.verifierDossier(utilisateur, dto.dossierId);
    try {
      return await this.prisma.declarationFiscale.create({
        data: {
          dossierId: dto.dossierId,
          type: dto.type,
          periode: dto.periode,
          montant: dto.montant ?? null,
          declareeParId: utilisateur.sub,
        },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          'Cette déclaration est déjà marquée déclarée',
        );
      }
      throw e;
    }
  }

  async annulerDeclaration(utilisateur: ChargeJeton, id: string) {
    const declaration = await this.prisma.declarationFiscale.findFirst({
      where: { id, dossier: { cabinetId: utilisateur.cabinetId } },
      select: { id: true },
    });
    if (!declaration) throw new NotFoundException('Déclaration introuvable');
    await this.prisma.declarationFiscale.delete({ where: { id } });
    return { id };
  }

  async changerParametres(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: ParametresFiscauxDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    return this.prisma.dossier.update({
      where: { id: dossierId },
      data: {
        centreImpots: dto.centreImpots,
        tauxAcompte: dto.tauxAcompte,
      },
      select: { id: true, centreImpots: true, tauxAcompte: true },
    });
  }
}
