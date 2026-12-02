import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import type { MessageDto } from './dto/discussion.dto';

// Les 200 derniers messages suffisent à l'écran ; les plus anciens restent en base
const AFFICHES = 200;

const SELECTION = {
  id: true,
  deCabinet: true,
  auteurNom: true,
  texte: true,
  creeLe: true,
  luLe: true,
} as const;

export interface MessageVu {
  id: string;
  deCabinet: boolean;
  auteurNom: string;
  texte: string;
  creeLe: Date;
  luLe: Date | null;
}

@Injectable()
export class DiscussionService {
  constructor(private readonly prisma: PrismaService) {}

  private async dossierDuCabinet(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { id: dossierId, cabinetId: utilisateur.cabinetId },
      select: { id: true, raisonSociale: true },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  // Le dossier de l'entreprise connectée, et le cabinet qui le suit (aucun si autonome)
  private async dossierDeLEntreprise(utilisateur: ChargeJeton) {
    if (!utilisateur.dossierId)
      throw new NotFoundException('Dossier introuvable');
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: utilisateur.dossierId },
      select: {
        id: true,
        raisonSociale: true,
        cabinet: { select: { nom: true, autonome: true } },
      },
    });
    if (!dossier) throw new NotFoundException('Dossier introuvable');
    return dossier;
  }

  private async fil(dossierId: string): Promise<MessageVu[]> {
    const messages = await this.prisma.message.findMany({
      where: { dossierId },
      select: SELECTION,
      orderBy: { creeLe: 'desc' },
      take: AFFICHES,
    });
    return messages.reverse();
  }

  // Ouvrir la discussion marque comme lus les messages venus de l'autre côté
  private marquerLus(dossierId: string, deCabinet: boolean) {
    return this.prisma.message.updateMany({
      where: { dossierId, deCabinet, luLe: null },
      data: { luLe: new Date() },
    });
  }

  // Côté cabinet : toutes les discussions, la plus récente en premier
  async discussions(utilisateur: ChargeJeton) {
    const dossiers = await this.prisma.dossier.findMany({
      where: { cabinetId: utilisateur.cabinetId },
      select: { id: true, raisonSociale: true },
      orderBy: { raisonSociale: 'asc' },
    });
    const ids = dossiers.map((d) => d.id);
    const [dates, nonLus] = await Promise.all([
      this.prisma.message.groupBy({
        by: ['dossierId'],
        where: { dossierId: { in: ids } },
        _max: { creeLe: true },
      }),
      this.prisma.message.groupBy({
        by: ['dossierId'],
        where: { dossierId: { in: ids }, deCabinet: false, luLe: null },
        _count: { _all: true },
      }),
    ]);
    // Le dernier message de chaque discussion
    const derniers =
      dates.length === 0
        ? []
        : await this.prisma.message.findMany({
            where: {
              OR: dates
                .filter((g) => g._max.creeLe !== null)
                .map((g) => ({
                  dossierId: g.dossierId,
                  creeLe: g._max.creeLe as Date,
                })),
            },
            select: { dossierId: true, ...SELECTION },
          });
    const dernier = new Map(derniers.map((m) => [m.dossierId, m]));
    const compte = new Map(nonLus.map((g) => [g.dossierId, g._count._all]));
    return dossiers
      .map((d) => {
        const m = dernier.get(d.id);
        return {
          dossierId: d.id,
          raisonSociale: d.raisonSociale,
          nonLus: compte.get(d.id) ?? 0,
          dernier: m
            ? {
                deCabinet: m.deCabinet,
                auteurNom: m.auteurNom,
                texte: m.texte.slice(0, 140),
                creeLe: m.creeLe,
              }
            : null,
        };
      })
      .sort((a, b) => {
        if (!a.dernier || !b.dernier) return a.dernier ? -1 : b.dernier ? 1 : 0;
        return b.dernier.creeLe.getTime() - a.dernier.creeLe.getTime();
      });
  }

  async nonLusCabinet(utilisateur: ChargeJeton): Promise<{ nonLus: number }> {
    const nonLus = await this.prisma.message.count({
      where: {
        deCabinet: false,
        luLe: null,
        dossier: { cabinetId: utilisateur.cabinetId },
      },
    });
    return { nonLus };
  }

  async lirePourCabinet(utilisateur: ChargeJeton, dossierId: string) {
    const dossier = await this.dossierDuCabinet(utilisateur, dossierId);
    await this.marquerLus(dossierId, false);
    return {
      raisonSociale: dossier.raisonSociale,
      messages: await this.fil(dossierId),
    };
  }

  async ecrireDuCabinet(
    utilisateur: ChargeJeton,
    dossierId: string,
    dto: MessageDto,
  ) {
    await this.dossierDuCabinet(utilisateur, dossierId);
    return this.creer(utilisateur, dossierId, true, dto.texte);
  }

  async lirePourEntreprise(utilisateur: ChargeJeton) {
    const dossier = await this.dossierDeLEntreprise(utilisateur);
    if (dossier.cabinet.autonome) {
      return { cabinet: null, messages: [] as MessageVu[] };
    }
    await this.marquerLus(dossier.id, true);
    return {
      cabinet: dossier.cabinet.nom,
      messages: await this.fil(dossier.id),
    };
  }

  async nonLusEntreprise(
    utilisateur: ChargeJeton,
  ): Promise<{ nonLus: number; avecCabinet: boolean }> {
    const dossier = await this.dossierDeLEntreprise(utilisateur);
    if (dossier.cabinet.autonome) return { nonLus: 0, avecCabinet: false };
    const nonLus = await this.prisma.message.count({
      where: { dossierId: dossier.id, deCabinet: true, luLe: null },
    });
    return { nonLus, avecCabinet: true };
  }

  async ecrireDeLEntreprise(utilisateur: ChargeJeton, dto: MessageDto) {
    const dossier = await this.dossierDeLEntreprise(utilisateur);
    if (dossier.cabinet.autonome) {
      throw new ForbiddenException(
        'Votre entreprise n’est suivie par aucun cabinet',
      );
    }
    return this.creer(utilisateur, dossier.id, false, dto.texte);
  }

  private async creer(
    utilisateur: ChargeJeton,
    dossierId: string,
    deCabinet: boolean,
    texte: string,
  ) {
    const auteur = await this.prisma.utilisateur.findUnique({
      where: { id: utilisateur.sub },
      select: { nom: true },
    });
    return this.prisma.message.create({
      data: {
        dossierId,
        deCabinet,
        auteurId: utilisateur.sub,
        auteurNom: auteur?.nom ?? 'Utilisateur',
        texte,
      },
      select: SELECTION,
    });
  }
}
