import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { StatutDemande } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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

const UNE_HEURE_MS = 3_600_000;
const UN_JOUR_MS = 86_400_000;
// Pièces du mois passé attendues le 10, pour laisser 5 jours au cabinet avant les déclarations du 15
const JOUR_ECHEANCE = 10;
// Rappel quand l'échéance est à 3 jours ou moins
const DELAI_RELANCE_MS = 3 * UN_JOUR_MS;

export interface AttendueActive {
  id: string;
  dossierId: string;
  description: string;
  creeParId: string;
}

// Mois dont on attend les pièces : le mois précédent
export function periodePrecedente(maintenant: Date): {
  cle: string;
  libelle: string;
} {
  const courant = maintenant.getUTCMonth();
  const annee =
    courant === 0
      ? maintenant.getUTCFullYear() - 1
      : maintenant.getUTCFullYear();
  const mois = courant === 0 ? 12 : courant;
  return {
    cle: `${annee}-${String(mois).padStart(2, '0')}`,
    libelle: `${NOMS_MOIS[mois - 1]} ${annee}`,
  };
}

// Le 10 du mois, ou 5 jours plus tard si le 10 est trop proche (modèle ajouté en cours de mois)
export function echeanceDuMois(maintenant: Date): Date {
  const annee = maintenant.getUTCFullYear();
  const mois = maintenant.getUTCMonth();
  const echeance = new Date(Date.UTC(annee, mois, JOUR_ECHEANCE, 12));
  if (echeance.getTime() - maintenant.getTime() < 4 * UN_JOUR_MS) {
    return new Date(Date.UTC(annee, mois, maintenant.getUTCDate() + 5, 12));
  }
  return echeance;
}

@Injectable()
export class RelancesService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly journal = new Logger(RelancesService.name);
  private depart?: NodeJS.Timeout;
  private minuteur?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  // Un passage peu après le démarrage, puis toutes les heures
  onApplicationBootstrap() {
    this.depart = setTimeout(() => void this.tourner(), 30_000);
    this.minuteur = setInterval(() => void this.tourner(), UNE_HEURE_MS);
    this.depart.unref();
    this.minuteur.unref();
  }

  onModuleDestroy() {
    if (this.depart) clearTimeout(this.depart);
    if (this.minuteur) clearInterval(this.minuteur);
  }

  async tourner(maintenant = new Date()): Promise<void> {
    try {
      const attendues = await this.prisma.pieceAttendue.findMany({
        where: { actif: true },
        select: {
          id: true,
          dossierId: true,
          description: true,
          creeParId: true,
        },
      });
      const creees = await this.creer(attendues, maintenant);
      const relancees = await this.prisma.demandePiece.updateMany({
        where: {
          statut: StatutDemande.OUVERTE,
          relanceLe: null,
          echeance: { lte: new Date(maintenant.getTime() + DELAI_RELANCE_MS) },
        },
        data: { relanceLe: maintenant },
      });
      if (creees > 0 || relancees.count > 0) {
        this.journal.log(
          `${creees} demande(s) créée(s), ${relancees.count} rappel(s)`,
        );
      }
    } catch (erreur) {
      this.journal.error(
        'Passage des relances interrompu',
        erreur instanceof Error ? erreur.stack : String(erreur),
      );
    }
  }

  // Une demande par pièce attendue et par mois : un second passage ne crée rien de plus
  async creer(attendues: AttendueActive[], maintenant: Date): Promise<number> {
    if (attendues.length === 0) return 0;
    const { cle, libelle } = periodePrecedente(maintenant);
    const echeance = echeanceDuMois(maintenant);
    const resultat = await this.prisma.demandePiece.createMany({
      data: attendues.map((a) => ({
        dossierId: a.dossierId,
        description: `${a.description} · ${libelle}`.slice(0, 160),
        echeance,
        demandeParId: a.creeParId,
        attendueId: a.id,
        periode: cle,
      })),
      skipDuplicates: true,
    });
    return resultat.count;
  }
}
