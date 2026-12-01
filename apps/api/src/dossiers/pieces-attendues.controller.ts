import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { CreerPieceAttendueDto } from './dto/piece-attendue.dto';
import { PiecesAttenduesService } from './pieces-attendues.service';

@Controller()
export class PiecesAttenduesController {
  constructor(private readonly attendues: PiecesAttenduesService) {}

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Get('dossiers/:id/pieces-attendues')
  lister(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.attendues.lister(id, utilisateur);
  }

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Post('dossiers/:id/pieces-attendues')
  ajouter(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: CreerPieceAttendueDto,
  ) {
    return this.attendues.ajouter(id, utilisateur, dto);
  }

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Post('pieces-attendues/:id/retirer')
  @HttpCode(HttpStatus.OK)
  retirer(
    @Param('id') id: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.attendues.retirer(id, utilisateur);
  }
}
