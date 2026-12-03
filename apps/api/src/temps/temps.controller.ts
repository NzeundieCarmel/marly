import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { CoutHoraireDto, TempsDto } from './dto/temps.dto';
import { TempsService } from './temps.service';

// Temps passé par le cabinet sur chaque dossier
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('dossiers/:dossierId/temps')
export class TempsController {
  constructor(private readonly temps: TempsService) {}

  @Get()
  lister(
    @Param('dossierId') dossierId: string,
    @Query('mois') mois: string | undefined,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.temps.lister(u, dossierId, mois);
  }

  @Post()
  ajouter(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: TempsDto,
  ) {
    return this.temps.ajouter(u, dossierId, dto);
  }

  @Delete(':id')
  supprimer(
    @Param('dossierId') dossierId: string,
    @Param('id') id: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.temps.supprimer(u, dossierId, id);
  }
}

// Rentabilité de chaque client pour le cabinet
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('rentabilite')
export class RentabiliteController {
  constructor(private readonly temps: TempsService) {}

  @Get()
  lire(
    @Query('annee') annee: string | undefined,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.temps.rentabilite(u, annee);
  }

  @Patch('cout-horaire')
  @HttpCode(HttpStatus.OK)
  changerCout(
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: CoutHoraireDto,
  ) {
    return this.temps.changerCoutHoraire(u, dto.coutHoraire);
  }
}
