import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { DossiersService } from './dossiers.service';
import type { CreerPieceAttendueDto } from './dto/piece-attendue.dto';
import { RelancesService } from './relances.service';

const MAXIMUM_PAR_DOSSIER = 20;

@Injectable()
export class PiecesAttenduesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossiersService,
    private readonly relances: RelancesService,
  ) {}

  async lister(dossierId: string, utilisateur: ChargeJeton) {
    await this.dossiers.verifierAcces(dossierId, utilisateur);
    return this.prisma.pieceAttendue.findMany({
      where: { dossierId, actif: true },
      orderBy: { creeLe: 'asc' },
      select: { id: true, description: true, creeLe: true },
    });
  }

  // La demande du mois en cours part tout de suite, sans attendre le prochain passage
  async ajouter(
    dossierId: string,
    utilisateur: ChargeJeton,
    dto: CreerPieceAttendueDto,
  ) {
    await this.dossiers.verifierAcces(dossierId, utilisateur);
    const nombre = await this.prisma.pieceAttendue.count({
      where: { dossierId, actif: true },
    });
    if (nombre >= MAXIMUM_PAR_DOSSIER) {
      throw new ConflictException(
        `${MAXIMUM_PAR_DOSSIER} pièces attendues au maximum par dossier`,
      );
    }
    const attendue = await this.prisma.pieceAttendue.create({
      data: {
        dossierId,
        description: dto.description,
        creeParId: utilisateur.sub,
      },
    });
    await this.relances.creer([attendue], new Date());
    return {
      id: attendue.id,
      description: attendue.description,
      creeLe: attendue.creeLe,
    };
  }

  // Arrête les demandes des mois suivants ; celles déjà envoyées restent
  async retirer(id: string, utilisateur: ChargeJeton) {
    const attendue = await this.prisma.pieceAttendue.findUnique({
      where: { id },
      select: { id: true, dossierId: true },
    });
    if (!attendue) throw new NotFoundException('Pièce attendue introuvable');
    try {
      await this.dossiers.verifierAcces(attendue.dossierId, utilisateur);
    } catch {
      throw new NotFoundException('Pièce attendue introuvable');
    }
    await this.prisma.pieceAttendue.update({
      where: { id },
      data: { actif: false },
    });
    return { id };
  }
}
