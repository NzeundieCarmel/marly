import { Controller, Get, Param, Query } from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { EtatsFinanciersService } from './etats-financiers.service';

@Controller('dossiers/:dossierId/etats-financiers')
export class EtatsFinanciersController {
  constructor(private readonly etats: EtatsFinanciersService) {}

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Get()
  lire(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Query('annee') annee?: string,
  ) {
    const n = Number(annee);
    const choisie =
      Number.isInteger(n) && n >= 2000 && n <= 2100
        ? n
        : new Date().getUTCFullYear();
    return this.etats.lire(dossierId, utilisateur, choisie);
  }
}
