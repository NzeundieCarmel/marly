import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { FicheCabinetDto } from './dto/honoraires.dto';
import { HonorairesService } from './honoraires.service';

// L'entreprise consulte les factures d'honoraires de son cabinet
@Roles('PME')
@Controller('mes-honoraires')
export class MesHonorairesController {
  constructor(private readonly honoraires: HonorairesService) {}

  @Get()
  lister(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.honoraires.mesFactures(utilisateur);
  }

  @Get(':id')
  lire(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.honoraires.maFacture(utilisateur, id);
  }
}

// Coordonnées du cabinet : lues par l'équipe, modifiées par le responsable
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('cabinet/fiche')
export class FicheCabinetController {
  constructor(private readonly honoraires: HonorairesService) {}

  @Get()
  lire(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.honoraires.lireFicheCabinet(utilisateur);
  }

  @Put()
  modifier(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: FicheCabinetDto,
  ) {
    return this.honoraires.modifierFicheCabinet(utilisateur, dto);
  }
}
