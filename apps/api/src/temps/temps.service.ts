import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StatutHonoraires } from '@prisma/client';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import type { TempsDto } from './dto/temps.dto';

const UNE_HEURE_MS = 3_600_000;

// Date du jour au Cameroun (UTC+1), AAAA-MM-JJ
const aujourdhui = () =>
  new Date(Date.now() + UNE_HEURE_MS).toISOString().slice(0, 10);

const jour = (valeur: string) => {
  const d = new Date(`${valeur}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== valeur) {
    throw new BadRequestException('Date invalide');
  }
  return d;
};

// Mois AAAA-MM : bornes [début, début du mois suivant[
function bornesMois(mois: string) {
  const a = Number(mois.slice(0, 4));
  const m = Number(mois.slice(5, 7));
  return {
    du: new Date(Date.UTC(a, m - 1, 1)),
    au: new Date(Date.UTC(a, m, 1)),
  };
}

const PAR_AN = { MENSUELLE: 12, TRIMESTRIELLE: 4, ANNUELLE: 1 } as const;

@Injectable()
export class TempsService {
  constructor(private readonly prisma: PrismaService) {}

  private async verifierDossier(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true, raisonSociale: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  // Le temps passé sur un dossier, mois par mois
  async lister(utilisateur: ChargeJeton, dossierId: string, mois?: string) {
    const dossier = await this.verifierDossier(utilisateur, dossierId);
    const leMois =
      mois && /^\d{4}-(0[1-9]|1[0-2])$/.test(mois)
        ? mois
        : aujourdhui().slice(0, 7);
    const { du, au } = bornesMois(leMois);
    const debutAnnee = new Date(Date.UTC(du.getUTCFullYear(), 0, 1));
    const [saisies, annee] = await Promise.all([
      this.prisma.tempsPasse.findMany({
        where: { dossierId, date: { gte: du, lt: au } },
        orderBy: [{ date: 'desc' }, { creeLe: 'desc' }],
      }),
      this.prisma.tempsPasse.aggregate({
        where: { dossierId, date: { gte: debutAnnee, lt: au } },
        _sum: { minutes: true },
      }),
    ]);
    return {
      raisonSociale: dossier.raisonSociale,
      mois: leMois,
      aujourdhui: aujourdhui(),
      totalMois: saisies.reduce((s, t) => s + t.minutes, 0),
      totalAnnee: annee._sum.minutes ?? 0,
      saisies: saisies.map((t) => ({
        id: t.id,
        date: t.date,
        minutes: t.minutes,
        tache: t.tache,
        note: t.note,
        auteurNom: t.auteurNom,
        modifiable:
          t.auteurId === utilisateur.sub || utilisateur.role === 'RESPONSABLE',
      })),
    };
  }

  async ajouter(utilisateur: ChargeJeton, dossierId: string, dto: TempsDto) {
    await this.verifierDossier(utilisateur, dossierId);
    const date = jour(dto.date);
    if (dto.date > aujourdhui()) {
      throw new BadRequestException(
        'Le temps se saisit une fois passé : la date ne peut pas être dans le futur',
      );
    }
    const auteur = await this.prisma.utilisateur.findUnique({
      where: { id: utilisateur.sub },
      select: { nom: true },
    });
    const t = await this.prisma.tempsPasse.create({
      data: {
        cabinetId: utilisateur.cabinetId,
        dossierId,
        auteurId: utilisateur.sub,
        auteurNom: auteur?.nom ?? 'Cabinet',
        date,
        minutes: dto.minutes,
        tache: dto.tache,
        note: dto.note || null,
      },
      select: { id: true },
    });
    return t;
  }

  async supprimer(utilisateur: ChargeJeton, dossierId: string, id: string) {
    await this.verifierDossier(utilisateur, dossierId);
    const t = await this.prisma.tempsPasse.findFirst({
      where: { id, dossierId },
      select: { id: true, auteurId: true },
    });
    if (!t) throw new NotFoundException('Saisie introuvable');
    if (t.auteurId !== utilisateur.sub && utilisateur.role !== 'RESPONSABLE') {
      throw new ForbiddenException(
        'Seul son auteur ou le responsable peut retirer cette saisie',
      );
    }
    await this.prisma.tempsPasse.delete({ where: { id: t.id } });
    return { id: t.id };
  }

  // Honoraires facturés face au temps passé, dossier par dossier, sur une année civile
  async rentabilite(utilisateur: ChargeJeton, anneeDemandee?: string) {
    const courante = Number(aujourdhui().slice(0, 4));
    const annee =
      anneeDemandee && /^20\d{2}$/.test(anneeDemandee)
        ? Number(anneeDemandee)
        : courante;
    const du = new Date(Date.UTC(annee, 0, 1));
    const au = new Date(Date.UTC(annee + 1, 0, 1));
    const cabinetId = utilisateur.cabinetId;

    const [cabinet, dossiers, temps, factures, reglements, parAuteur] =
      await Promise.all([
        this.prisma.cabinet.findUnique({
          where: { id: cabinetId },
          select: { coutHoraire: true },
        }),
        this.prisma.dossier.findMany({
          where: { cabinetId },
          select: {
            id: true,
            raisonSociale: true,
            responsable: { select: { nom: true } },
            lettreMission: {
              select: { montantHt: true, periodicite: true, actif: true },
            },
          },
          orderBy: { raisonSociale: 'asc' },
        }),
        this.prisma.tempsPasse.groupBy({
          by: ['dossierId'],
          where: { cabinetId, date: { gte: du, lt: au } },
          _sum: { minutes: true },
        }),
        this.prisma.factureHonoraires.groupBy({
          by: ['dossierId'],
          where: {
            cabinetId,
            statut: StatutHonoraires.EMISE,
            dateEmission: { gte: du, lt: au },
          },
          _sum: { montantHt: true },
        }),
        this.prisma.reglementHonoraires.findMany({
          where: { facture: { cabinetId }, date: { gte: du, lt: au } },
          select: { montant: true, facture: { select: { dossierId: true } } },
        }),
        this.prisma.tempsPasse.groupBy({
          by: ['auteurNom'],
          where: { cabinetId, date: { gte: du, lt: au } },
          _sum: { minutes: true },
          orderBy: { auteurNom: 'asc' },
        }),
      ]);
    const coutHoraire = cabinet?.coutHoraire ?? 0;
    const minutes = new Map(
      temps.map((t) => [t.dossierId, t._sum.minutes ?? 0]),
    );
    const factureHt = new Map(
      factures.map((f) => [f.dossierId, f._sum.montantHt ?? 0]),
    );
    const encaisse = new Map<string, number>();
    for (const r of reglements) {
      encaisse.set(
        r.facture.dossierId,
        (encaisse.get(r.facture.dossierId) ?? 0) + r.montant,
      );
    }

    const lignes = dossiers
      .map((d) => {
        const m = minutes.get(d.id) ?? 0;
        const honoraires = factureHt.get(d.id) ?? 0;
        const cout = Math.round((m * coutHoraire) / 60);
        const lm = d.lettreMission;
        return {
          dossierId: d.id,
          raisonSociale: d.raisonSociale,
          responsable: d.responsable?.nom ?? null,
          minutes: m,
          honorairesHt: honoraires,
          encaisse: encaisse.get(d.id) ?? 0,
          cout,
          marge: honoraires - cout,
          // Ce que rapporte réellement une heure passée sur ce dossier
          tauxHoraire: m > 0 ? Math.round((honoraires * 60) / m) : null,
          prevuAnnuelHt: lm?.actif
            ? lm.montantHt * PAR_AN[lm.periodicite]
            : null,
        };
      })
      .filter(
        (l) => l.minutes > 0 || l.honorairesHt > 0 || l.prevuAnnuelHt !== null,
      );

    const total = lignes.reduce(
      (s, l) => ({
        minutes: s.minutes + l.minutes,
        honorairesHt: s.honorairesHt + l.honorairesHt,
        encaisse: s.encaisse + l.encaisse,
        cout: s.cout + l.cout,
        marge: s.marge + l.marge,
      }),
      { minutes: 0, honorairesHt: 0, encaisse: 0, cout: 0, marge: 0 },
    );

    return {
      annee,
      anneeCourante: courante,
      coutHoraire,
      peutModifierCout: utilisateur.role === 'RESPONSABLE',
      total: {
        ...total,
        tauxHoraire:
          total.minutes > 0
            ? Math.round((total.honorairesHt * 60) / total.minutes)
            : null,
      },
      lignes,
      collaborateurs: parAuteur.map((a) => ({
        nom: a.auteurNom,
        minutes: a._sum.minutes ?? 0,
      })),
      sansTemps: lignes.filter((l) => l.minutes === 0).length,
    };
  }

  async changerCoutHoraire(utilisateur: ChargeJeton, coutHoraire: number) {
    if (utilisateur.role !== 'RESPONSABLE') {
      throw new ForbiddenException(
        'Seul le responsable du cabinet fixe le coût horaire',
      );
    }
    await this.prisma.cabinet.update({
      where: { id: utilisateur.cabinetId },
      data: { coutHoraire },
    });
    return { coutHoraire };
  }
}
