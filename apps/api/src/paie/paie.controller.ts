import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { BulletinDto, ParametresPaieDto, SalarieDto } from './dto/paie.dto';
import { PaieService } from './paie.service';

// Le cabinet tient la paie de ses clients : salariés, bulletins, écriture de paie
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('dossiers/:dossierId/paie')
export class PaieController {
  constructor(private readonly paie: PaieService) {}

  @Get()
  lire(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Query('mois') mois?: string,
  ) {
    return this.paie.lire(utilisateur, dossierId, mois);
  }

  @Post('salaries')
  ajouterSalarie(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: SalarieDto,
  ) {
    return this.paie.ajouterSalarie(utilisateur, dossierId, dto);
  }

  @Put('salaries/:id')
  modifierSalarie(
    @Param('dossierId') dossierId: string,
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: SalarieDto,
  ) {
    return this.paie.modifierSalarie(utilisateur, dossierId, id, dto);
  }

  @Patch('parametres')
  changerParametres(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: ParametresPaieDto,
  ) {
    return this.paie.changerParametres(utilisateur, dossierId, dto);
  }

  @Post('bulletins')
  etablir(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: BulletinDto,
  ) {
    return this.paie.etablirBulletin(utilisateur, dossierId, dto);
  }

  @Get('bulletins/:id')
  lireBulletin(
    @Param('dossierId') dossierId: string,
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.paie.lireBulletin(utilisateur, dossierId, id);
  }

  @Post('bulletins/:id/annuler')
  @HttpCode(HttpStatus.OK)
  annuler(
    @Param('dossierId') dossierId: string,
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.paie.annulerBulletin(utilisateur, dossierId, id);
  }
}
