import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { ImportReleveDto, PasserLigneDto } from './dto/banque.dto';
import { BanqueService } from './banque.service';

// Relevés bancaires et rapprochement, tenus par le cabinet
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('dossiers/:dossierId/banque')
export class BanqueController {
  constructor(private readonly banque: BanqueService) {}

  @Get()
  lister(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.banque.lister(u, dossierId);
  }

  @Post('releves')
  importer(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: ImportReleveDto,
  ) {
    return this.banque.importer(u, dossierId, dto);
  }

  @Get('releves/:releveId')
  detail(
    @Param('dossierId') dossierId: string,
    @Param('releveId') releveId: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.banque.detail(u, dossierId, releveId);
  }

  @Post('releves/:releveId/rapprocher')
  @HttpCode(HttpStatus.OK)
  rapprocher(
    @Param('dossierId') dossierId: string,
    @Param('releveId') releveId: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.banque.relancerRapprochement(u, dossierId, releveId);
  }

  @Delete('releves/:releveId')
  supprimer(
    @Param('dossierId') dossierId: string,
    @Param('releveId') releveId: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.banque.supprimer(u, dossierId, releveId);
  }

  @Post('lignes/:ligneId/passer')
  @HttpCode(HttpStatus.OK)
  passer(
    @Param('dossierId') dossierId: string,
    @Param('ligneId') ligneId: string,
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: PasserLigneDto,
  ) {
    return this.banque.passer(u, dossierId, ligneId, dto);
  }

  @Post('lignes/:ligneId/ignorer')
  @HttpCode(HttpStatus.OK)
  ignorer(
    @Param('dossierId') dossierId: string,
    @Param('ligneId') ligneId: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.banque.ignorer(u, dossierId, ligneId);
  }

  @Post('lignes/:ligneId/retablir')
  @HttpCode(HttpStatus.OK)
  retablir(
    @Param('dossierId') dossierId: string,
    @Param('ligneId') ligneId: string,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.banque.retablir(u, dossierId, ligneId);
  }
}
