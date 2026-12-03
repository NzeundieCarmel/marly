import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { DelettrerDto, LettrageAutoDto, LettrerDto } from './dto/lettrage.dto';
import { LettrageService } from './lettrage.service';

// Lettrage des comptes de tiers, tenu par le cabinet
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('dossiers/:dossierId/lettrage')
export class LettrageController {
  constructor(private readonly lettrage: LettrageService) {}

  @Get()
  lire(
    @Param('dossierId') dossierId: string,
    @Query('compte') compte: string | undefined,
    @UtilisateurCourant() u: ChargeJeton,
  ) {
    return this.lettrage.lire(u, dossierId, compte);
  }

  @Post('lettrer')
  @HttpCode(HttpStatus.OK)
  lettrer(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: LettrerDto,
  ) {
    return this.lettrage.lettrer(u, dossierId, dto.mouvementIds);
  }

  @Post('delettrer')
  @HttpCode(HttpStatus.OK)
  delettrer(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: DelettrerDto,
  ) {
    return this.lettrage.delettrer(u, dossierId, dto.compte, dto.lettre);
  }

  @Post('auto')
  @HttpCode(HttpStatus.OK)
  auto(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() u: ChargeJeton,
    @Body() dto: LettrageAutoDto,
  ) {
    return this.lettrage.auto(u, dossierId, dto.compte);
  }
}
