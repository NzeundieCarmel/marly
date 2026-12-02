import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrigineEcriture, Prisma, StatutBulletin } from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { GrandLivreService } from '../comptabilite/grand-livre.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  calculerPaie,
  lignesEcriturePaie,
  type CalculPaie,
} from './bareme-paie';
import type {
  BulletinDto,
  ParametresPaieDto,
  SalarieDto,
} from './dto/paie.dto';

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

const MAX_SALARIES = 200;

const libelleMois = (periode: string) =>
  `${NOMS_MOIS[Number(periode.slice(5, 7)) - 1]} ${periode.slice(0, 4)}`;

// Le mois en cours, à l'heure du Cameroun
function moisCourant(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Douala',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7);
}

function lireMois(texte?: string): string | null {
  const lu = /^(\d{4})-(\d{2})$/.exec(texte ?? '');
  if (!lu) return null;
  const mois = Number(lu[2]);
  return mois >= 1 && mois <= 12 ? `${lu[1]}-${lu[2]}` : null;
}

// Dernier jour du mois, date de l'écriture de paie
function finDuMois(periode: string): Date {
  return new Date(
    Date.UTC(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 0),
  );
}

export interface SalarieFige {
  nom: string;
  poste: string | null;
  matricule: string | null;
  numeroCnps: string | null;
  dateEmbauche: string;
}

const SELECTION_SALARIE = {
  id: true,
  nom: true,
  poste: true,
  matricule: true,
  numeroCnps: true,
  dateEmbauche: true,
  salaireBase: true,
  actif: true,
} satisfies Prisma.SalarieSelect;

@Injectable()
export class PaieService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grandLivre: GrandLivreService,
  ) {}

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: {
        id: true,
        raisonSociale: true,
        niu: true,
        tauxPrestationsFamiliales: true,
        tauxAccidentsTravail: true,
      },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  // La paie d'un mois : salariés, bulletins établis et totaux à déclarer
  async lire(
    utilisateur: ChargeJeton,
    dossierId: string,
    moisDemande?: string,
  ) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const mois = lireMois(moisDemande) ?? moisCourant();
    const [salaries, bulletins] = await Promise.all([
      this.prisma.salarie.findMany({
        where: { dossierId },
        select: SELECTION_SALARIE,
        orderBy: [{ actif: 'desc' }, { nom: 'asc' }],
      }),
      this.prisma.bulletinPaie.findMany({
        where: { dossierId, periode: mois, statut: StatutBulletin.VALIDE },
        select: {
          id: true,
          salarieId: true,
          brutTotal: true,
          netAPayer: true,
          cnps: true,
          impots: true,
          coutTotal: true,
        },
      }),
    ]);
    const parSalarie = new Map(bulletins.map((b) => [b.salarieId, b]));
    const somme = (
      cle: 'brutTotal' | 'netAPayer' | 'cnps' | 'impots' | 'coutTotal',
    ) => bulletins.reduce((s, b) => s + b[cle], 0);
    return {
      mois,
      libelle: libelleMois(mois),
      raisonSociale: dossier.raisonSociale,
      parametres: {
        tauxPrestationsFamiliales: Number(dossier.tauxPrestationsFamiliales),
        tauxAccidentsTravail: Number(dossier.tauxAccidentsTravail),
      },
      salaries: salaries.map((s) => {
        const b = parSalarie.get(s.id);
        return {
          ...s,
          bulletin: b
            ? { id: b.id, brutTotal: b.brutTotal, netAPayer: b.netAPayer }
            : null,
        };
      }),
      totaux: {
        bulletins: bulletins.length,
        brut: somme('brutTotal'),
        net: somme('netAPayer'),
        cnps: somme('cnps'),
        impots: somme('impots'),
        cout: somme('coutTotal'),
      },
    };
  }

  async ajouterSalarie(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: SalarieDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const nombre = await this.prisma.salarie.count({ where: { dossierId } });
    if (nombre >= MAX_SALARIES) {
      throw new ConflictException(
        `${MAX_SALARIES} salariés au maximum par dossier`,
      );
    }
    return this.prisma.salarie.create({
      data: {
        dossierId,
        nom: dto.nom,
        poste: dto.poste || null,
        matricule: dto.matricule || null,
        numeroCnps: dto.numeroCnps || null,
        dateEmbauche: new Date(`${dto.dateEmbauche}T00:00:00Z`),
        salaireBase: dto.salaireBase,
        creeParId: utilisateur.sub,
      },
      select: SELECTION_SALARIE,
    });
  }

  async modifierSalarie(
    utilisateur: ChargeJeton,
    dossierId: string,
    id: string,
    dto: SalarieDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const salarie = await this.prisma.salarie.findFirst({
      where: { id, dossierId },
      select: { id: true },
    });
    if (!salarie) throw new NotFoundException('Salarié introuvable');
    return this.prisma.salarie.update({
      where: { id },
      data: {
        nom: dto.nom,
        poste: dto.poste || null,
        matricule: dto.matricule || null,
        numeroCnps: dto.numeroCnps || null,
        dateEmbauche: new Date(`${dto.dateEmbauche}T00:00:00Z`),
        salaireBase: dto.salaireBase,
        actif: dto.actif ?? true,
      },
      select: SELECTION_SALARIE,
    });
  }

  async changerParametres(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: ParametresPaieDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    return this.prisma.dossier.update({
      where: { id: dossierId },
      data: {
        tauxPrestationsFamiliales: dto.tauxPrestationsFamiliales,
        tauxAccidentsTravail: dto.tauxAccidentsTravail,
      },
      select: { tauxPrestationsFamiliales: true, tauxAccidentsTravail: true },
    });
  }

  // Calcule le bulletin du mois et passe l'écriture de paie au grand livre
  async etablirBulletin(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: BulletinDto,
  ) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const salarie = await this.prisma.salarie.findFirst({
      where: { id: dto.salarieId, dossierId },
      select: SELECTION_SALARIE,
    });
    if (!salarie) throw new NotFoundException('Salarié introuvable');
    if (!salarie.actif) {
      throw new BadRequestException(
        'Ce salarié ne fait plus partie de l’effectif',
      );
    }
    if (salarie.dateEmbauche.toISOString().slice(0, 7) > dto.periode) {
      throw new BadRequestException(
        'Le salarié n’était pas encore embauché ce mois-là',
      );
    }
    const calcul = calculerPaie({
      salaireBase: salarie.salaireBase,
      primes: dto.primes,
      indemnites: dto.indemnites,
      tauxPrestationsFamiliales: Number(dossier.tauxPrestationsFamiliales),
      tauxAccidentsTravail: Number(dossier.tauxAccidentsTravail),
    });
    const fige: SalarieFige = {
      nom: salarie.nom,
      poste: salarie.poste,
      matricule: salarie.matricule,
      numeroCnps: salarie.numeroCnps,
      dateEmbauche: salarie.dateEmbauche.toISOString().slice(0, 10),
    };
    const cnpsEmployeur =
      calcul.employeur.pension +
      calcul.employeur.prestationsFamiliales +
      calcul.employeur.accidentsTravail;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const bulletin = await tx.bulletinPaie.create({
          data: {
            dossierId,
            salarieId: salarie.id,
            periode: dto.periode,
            salarieFige: fige as unknown as Prisma.InputJsonValue,
            calcul: calcul as unknown as Prisma.InputJsonValue,
            brutTotal: calcul.brutTotal,
            netAPayer: calcul.netAPayer,
            cnps: calcul.salarie.cnps + cnpsEmployeur,
            impots:
              calcul.salarie.total -
              calcul.salarie.cnps +
              calcul.employeur.cfc +
              calcul.employeur.fne,
            coutTotal: calcul.coutTotal,
            creeParId: utilisateur.sub,
          },
          select: { id: true },
        });
        const ecriture = await this.grandLivre.passer(tx, {
          dossierId,
          journal: 'OD',
          date: finDuMois(dto.periode),
          libelle: `Paie ${libelleMois(dto.periode)} · ${salarie.nom}`,
          origine: OrigineEcriture.PAIE,
          origineId: `paie:${bulletin.id}`,
          creeParId: utilisateur.sub,
          lignes: lignesEcriturePaie(calcul, salarie.nom),
        });
        await tx.bulletinPaie.update({
          where: { id: bulletin.id },
          data: { ecritureId: ecriture.id },
        });
        return { id: bulletin.id };
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          'Ce salarié a déjà un bulletin pour ce mois',
        );
      }
      throw e;
    }
  }

  async lireBulletin(utilisateur: ChargeJeton, dossierId: string, id: string) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const b = await this.prisma.bulletinPaie.findFirst({
      where: { id, dossierId },
    });
    if (!b) throw new NotFoundException('Bulletin introuvable');
    const periode = b.periode.slice(0, 7);
    return {
      id: b.id,
      periode,
      libelle: libelleMois(periode),
      statut: b.statut,
      annuleLe: b.annuleLe,
      creeLe: b.creeLe,
      employeur: { raisonSociale: dossier.raisonSociale, niu: dossier.niu },
      salarie: b.salarieFige as unknown as SalarieFige,
      calcul: b.calcul as unknown as CalculPaie,
    };
  }

  // Annuler : l'écriture de paie est contre-passée et le mois redevient libre
  async annulerBulletin(
    utilisateur: ChargeJeton,
    dossierId: string,
    id: string,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const b = await this.prisma.bulletinPaie.findFirst({
      where: { id, dossierId },
      select: {
        id: true,
        periode: true,
        statut: true,
        calcul: true,
        salarieFige: true,
      },
    });
    if (!b) throw new NotFoundException('Bulletin introuvable');
    if (b.statut === StatutBulletin.ANNULE) {
      throw new ConflictException('Ce bulletin est déjà annulé');
    }
    const calcul = b.calcul as unknown as CalculPaie;
    const salarie = b.salarieFige as unknown as SalarieFige;
    await this.prisma.$transaction(async (tx) => {
      await this.grandLivre.passer(tx, {
        dossierId,
        journal: 'OD',
        date: finDuMois(b.periode),
        libelle: `Annulation paie ${libelleMois(b.periode)} · ${salarie.nom}`,
        origine: OrigineEcriture.PAIE,
        origineId: `paie-annulation:${b.id}`,
        creeParId: utilisateur.sub,
        lignes: lignesEcriturePaie(calcul, salarie.nom).map((l) => ({
          ...l,
          debit: l.credit,
          credit: l.debit,
        })),
      });
      await tx.bulletinPaie.update({
        where: { id: b.id },
        data: {
          statut: StatutBulletin.ANNULE,
          periode: `${b.periode}~${b.id}`,
          annuleLe: new Date(),
        },
      });
    });
    return { id: b.id };
  }
}
