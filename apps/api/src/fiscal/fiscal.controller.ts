import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { MarquerDeclareeDto, ParametresFiscauxDto } from './dto/fiscal.dto';
import { FiscalService } from './fiscal.service';

@Controller('fiscal')
export class FiscalController {
  constructor(private readonly fiscal: FiscalService) {}

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Get('calendrier')
  calendrier(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Query('mois') mois?: string,
  ) {
    return this.fiscal.calendrier(utilisateur, mois);
  }

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Post('declarations')
  marquer(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: MarquerDeclareeDto,
  ) {
    return this.fiscal.marquerDeclaree(utilisateur, dto);
  }

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Delete('declarations/:id')
  annuler(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Param('id') id: string,
  ) {
    return this.fiscal.annulerDeclaration(utilisateur, id);
  }

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Patch('dossiers/:dossierId')
  parametres(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Param('dossierId') dossierId: string,
    @Body() dto: ParametresFiscauxDto,
  ) {
    return this.fiscal.changerParametres(utilisateur, dossierId, dto);
  }
}
