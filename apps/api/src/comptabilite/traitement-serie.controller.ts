import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { ValiderLotDto } from './dto/valider-lot.dto';
import { TraitementSerieService } from './traitement-serie.service';

@Controller('cabinet/pieces')
export class TraitementSerieController {
  constructor(private readonly service: TraitementSerieService) {}

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Get()
  lister(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Query('dossier') dossier?: string,
  ) {
    return this.service.lister(utilisateur, dossier || undefined);
  }

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Post('valider')
  @HttpCode(HttpStatus.OK)
  valider(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: ValiderLotDto,
  ) {
    return this.service.valider(utilisateur, dto.ids);
  }
}
