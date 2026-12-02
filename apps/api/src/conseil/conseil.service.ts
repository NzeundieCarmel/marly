import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import type { NoteConseilDto } from './dto/conseil.dto';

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

// Grandes familles de charges du plan SYSCOHADA
const POSTES: Record<string, string> = {
  '60': 'Achats',
  '61': 'Transports',
  '62': 'Services extérieurs',
  '63': 'Autres services extérieurs',
  '64': 'Impôts et taxes',
  '65': 'Autres charges',
  '66': 'Charges de personnel',
  '67': 'Frais financiers',
  '68': 'Dotations aux amortissements',
  '69': 'Dotations aux provisions',
};

const TRESORERIE = ['52', '53', '55', '57'];
// Une hausse ou une baisse de 20 % ou plus mérite d'être signalée
const SEUIL_VARIATION = 20;

export interface Indicateurs {
  chiffreAffaires: number;
  achats: number;
  margeBrute: number;
  charges: number;
  resultat: number;
  tresorerie: number;
  creancesClients: number;
  dettesFournisseurs: number;
  postes: { libelle: string; montant: number }[];
  ecritures: number;
}

interface Mois {
  annee: number;
  mois: number;
}

const cleMois = (m: Mois) => `${m.annee}-${String(m.mois).padStart(2, '0')}`;
const libelleMois = (m: Mois) => `${NOMS_MOIS[m.mois - 1]} ${m.annee}`;
const debutMois = (m: Mois) => new Date(Date.UTC(m.annee, m.mois - 1, 1));
function decaler(m: Mois, n: number): Mois {
  const index = m.annee * 12 + (m.mois - 1) + n;
  return { annee: Math.floor(index / 12), mois: (index % 12) + 1 };
}
function lireMois(texte: string | undefined): Mois | null {
  const lu = /^(\d{4})-(\d{2})$/.exec(texte ?? '');
  if (!lu) return null;
  const mois = Number(lu[2]);
  return mois >= 1 && mois <= 12 ? { annee: Number(lu[1]), mois } : null;
}
// Le mois écoulé, à l'heure du Cameroun
function moisPrecedent(): Mois {
  const jour = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Douala',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  return decaler(
    { annee: Number(jour.slice(0, 4)), mois: Number(jour.slice(5, 7)) },
    -1,
  );
}

const fcfa = (n: number) =>
  `${new Intl.NumberFormat('fr-FR').format(n).replace(/[\u00a0\u202f]/g, ' ')} FCFA`;

function variation(actuel: number, avant: number): number | null {
  if (avant === 0) return null;
  return Math.round(((actuel - avant) / Math.abs(avant)) * 100);
}

// Ce qu'un comptable remarquerait en lisant les chiffres du mois
function observer(m: Indicateurs, p: Indicateurs): string[] {
  const points: string[] = [];
  if (m.ecritures === 0) {
    points.push(
      'Aucune écriture ce mois : les pièces ne sont peut-être pas encore traitées.',
    );
    return points;
  }
  if (m.resultat < 0)
    points.push(`Le mois se termine en perte de ${fcfa(-m.resultat)}.`);
  const ca = variation(m.chiffreAffaires, p.chiffreAffaires);
  if (ca !== null && Math.abs(ca) >= SEUIL_VARIATION) {
    points.push(
      `Chiffre d'affaires en ${ca > 0 ? 'hausse' : 'baisse'} de ${Math.abs(ca)} % sur le mois précédent.`,
    );
  }
  const charges = variation(m.charges, p.charges);
  if (charges !== null && charges >= SEUIL_VARIATION) {
    points.push(`Charges en hausse de ${charges} % sur le mois précédent.`);
  }
  if (m.tresorerie < 0) {
    points.push(
      `Trésorerie négative (${fcfa(m.tresorerie)}) : risque de découvert.`,
    );
  } else if (p.tresorerie > 0 && m.tresorerie < p.tresorerie / 2) {
    points.push('La trésorerie a baissé de plus de moitié en un mois.');
  }
  if (m.chiffreAffaires > 0 && m.creancesClients > m.chiffreAffaires) {
    points.push(
      'Les clients doivent plus d’un mois de chiffre d’affaires : pensez aux relances.',
    );
  }
  return points;
}

@Injectable()
export class ConseilService {
  constructor(private readonly prisma: PrismaService) {}

  async indicateurs(dossierId: string, m: Mois): Promise<Indicateurs> {
    const debut = debutMois(m);
    const fin = debutMois(decaler(m, 1));
    const [gestion, bilan, ecritures] = await Promise.all([
      this.prisma.mouvementComptable.groupBy({
        by: ['compte'],
        where: {
          dossierId,
          date: { gte: debut, lt: fin },
          OR: [
            { compte: { startsWith: '6' } },
            { compte: { startsWith: '7' } },
          ],
        },
        _sum: { debit: true, credit: true },
      }),
      this.prisma.mouvementComptable.groupBy({
        by: ['compte'],
        where: {
          dossierId,
          date: { lt: fin },
          OR: [...TRESORERIE, '40', '41'].map((p) => ({
            compte: { startsWith: p },
          })),
        },
        _sum: { debit: true, credit: true },
      }),
      this.prisma.ecritureComptable.count({
        where: { dossierId, date: { gte: debut, lt: fin } },
      }),
    ]);

    const solde = (lignes: typeof gestion, prefixes: string[]) =>
      lignes
        .filter((l) => prefixes.some((p) => l.compte.startsWith(p)))
        .reduce((t, l) => t + (l._sum.debit ?? 0) - (l._sum.credit ?? 0), 0);

    const chiffreAffaires = -solde(gestion, ['70']);
    const achats = solde(gestion, ['60']);
    const charges = solde(gestion, ['6']);
    const produits = -solde(gestion, ['7']);
    const postes = Object.entries(POSTES)
      .map(([prefixe, libelle]) => ({
        libelle,
        montant: solde(gestion, [prefixe]),
      }))
      .filter((p) => p.montant > 0)
      .sort((a, b) => b.montant - a.montant)
      .slice(0, 4);

    return {
      chiffreAffaires,
      achats,
      margeBrute: chiffreAffaires - achats,
      charges,
      resultat: produits - charges,
      tresorerie: solde(bilan, TRESORERIE),
      creancesClients: Math.max(0, solde(bilan, ['41'])),
      dettesFournisseurs: Math.max(0, -solde(bilan, ['40'])),
      postes,
      ecritures,
    };
  }

  private async bilan(dossierId: string, m: Mois) {
    const [actuel, precedent] = await Promise.all([
      this.indicateurs(dossierId, m),
      this.indicateurs(dossierId, decaler(m, -1)),
    ]);
    return {
      mois: cleMois(m),
      libelle: libelleMois(m),
      indicateurs: actuel,
      precedent,
      points: observer(actuel, precedent),
    };
  }

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true, raisonSociale: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  async lirePourCabinet(
    utilisateur: ChargeJeton,
    dossierId: string,
    mois?: string,
  ) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const m = lireMois(mois) ?? moisPrecedent();
    const [bilan, note, publications] = await Promise.all([
      this.bilan(dossierId, m),
      this.prisma.noteConseil.findUnique({
        where: { dossierId_periode: { dossierId, periode: cleMois(m) } },
        select: { commentaire: true, publieeLe: true },
      }),
      this.prisma.noteConseil.findMany({
        where: { dossierId, publieeLe: { not: null } },
        orderBy: { periode: 'desc' },
        take: 12,
        select: { periode: true, publieeLe: true },
      }),
    ]);
    return {
      raisonSociale: dossier.raisonSociale,
      ...bilan,
      note,
      publications,
    };
  }

  async enregistrer(
    utilisateur: ChargeJeton,
    dossierId: string,
    mois: string,
    dto: NoteConseilDto,
  ) {
    await this.verifierDossier(utilisateur, dossierId);
    const m = lireMois(mois);
    if (!m) throw new NotFoundException('Mois invalide');
    const periode = cleMois(m);
    const existante = await this.prisma.noteConseil.findUnique({
      where: { dossierId_periode: { dossierId, periode } },
      select: { publieeLe: true },
    });
    const publieeLe = dto.publiee ? (existante?.publieeLe ?? new Date()) : null;
    await this.prisma.noteConseil.upsert({
      where: { dossierId_periode: { dossierId, periode } },
      create: {
        dossierId,
        periode,
        commentaire: dto.commentaire || null,
        publieeLe,
        publieeParId: dto.publiee ? utilisateur.sub : null,
      },
      update: {
        commentaire: dto.commentaire || null,
        publieeLe,
        publieeParId: dto.publiee ? utilisateur.sub : null,
      },
    });
    return this.lirePourCabinet(utilisateur, dossierId, periode);
  }

  // Seuls les bilans publiés par le cabinet sont visibles de l'entreprise
  async lirePourEntreprise(utilisateur: ChargeJeton, mois?: string) {
    if (!utilisateur.dossierId) {
      throw new ForbiddenException('Aucun dossier rattaché à ce compte');
    }
    const dossierId = utilisateur.dossierId;
    const publiees = await this.prisma.noteConseil.findMany({
      where: { dossierId, publieeLe: { not: null } },
      orderBy: { periode: 'desc' },
      take: 12,
      select: { periode: true, commentaire: true, publieeLe: true },
    });
    const historique = publiees.map((n) => {
      const m = lireMois(n.periode) as Mois;
      return { periode: n.periode, libelle: libelleMois(m) };
    });
    const choisie = mois
      ? publiees.find((n) => n.periode === mois)
      : publiees[0];
    if (mois && !choisie) throw new NotFoundException('Bilan introuvable');
    if (!choisie) return { bilan: null, historique };
    const bilan = await this.bilan(
      dossierId,
      lireMois(choisie.periode) as Mois,
    );
    return {
      bilan: {
        ...bilan,
        commentaire: choisie.commentaire,
        publieeLe: choisie.publieeLe,
      },
      historique,
    };
  }
}
