import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { EncaissementDto, LettreMissionDto } from './dto/honoraires.dto';
import { HonorairesService } from './honoraires.service';

@Roles('RESPONSABLE', 'COMPTABLE')
@Controller()
export class HonorairesController {
  constructor(private readonly honoraires: HonorairesService) {}

  @Get('honoraires')
  tableau(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.honoraires.tableau(utilisateur);
  }

  @Post('honoraires/facturer')
  @HttpCode(HttpStatus.OK)
  facturer(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.honoraires.facturer(utilisateur);
  }

  @Get('honoraires/factures/:id')
  lireFacture(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.honoraires.lireFacture(utilisateur, id);
  }

  @Post('honoraires/factures/:id/reglements')
  encaisser(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: EncaissementDto,
  ) {
    return this.honoraires.encaisser(utilisateur, id, dto);
  }

  @Post('honoraires/factures/:id/annuler')
  @HttpCode(HttpStatus.OK)
  annuler(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.honoraires.annuler(utilisateur, id);
  }

  @Get('dossiers/:id/lettre-mission')
  lireLettre(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.honoraires.lireLettre(utilisateur, id);
  }

  @Put('dossiers/:id/lettre-mission')
  enregistrerLettre(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: LettreMissionDto,
  ) {
    return this.honoraires.enregistrerLettre(utilisateur, id, dto);
  }

  @Post('dossiers/:id/lettre-mission/arreter')
  @HttpCode(HttpStatus.OK)
  arreterLettre(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.honoraires.arreterLettre(utilisateur, id);
  }
}
