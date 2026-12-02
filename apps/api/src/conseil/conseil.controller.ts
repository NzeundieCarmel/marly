import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { NoteConseilDto } from './dto/conseil.dto';
import { ConseilService } from './conseil.service';

// Le cabinet prépare et publie le bilan mensuel de chaque client
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('dossiers/:dossierId/conseil')
export class ConseilController {
  constructor(private readonly conseil: ConseilService) {}

  @Get()
  lire(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Query('mois') mois?: string,
  ) {
    return this.conseil.lirePourCabinet(utilisateur, dossierId, mois);
  }

  @Put(':mois')
  enregistrer(
    @Param('dossierId') dossierId: string,
    @Param('mois') mois: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: NoteConseilDto,
  ) {
    return this.conseil.enregistrer(utilisateur, dossierId, mois, dto);
  }
}

// L'entreprise lit les bilans que son cabinet a publiés
@Roles('PME')
@Controller('mon-conseil')
export class MonConseilController {
  constructor(private readonly conseil: ConseilService) {}

  @Get()
  dernier(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.conseil.lirePourEntreprise(utilisateur);
  }

  @Get(':mois')
  lire(
    @Param('mois') mois: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.conseil.lirePourEntreprise(utilisateur, mois);
  }
}
