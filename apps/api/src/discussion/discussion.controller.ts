import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import type { ChargeJeton } from '../auth/auth.service';
import { Roles } from '../auth/roles.decorator';
import { UtilisateurCourant } from '../auth/utilisateur-courant.decorator';
import { MessageDto } from './dto/discussion.dto';
import { DiscussionService } from './discussion.service';

// Le cabinet : la liste des discussions et le compteur de messages non lus
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('discussions')
export class DiscussionsController {
  constructor(private readonly discussion: DiscussionService) {}

  @Get()
  lister(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.discussion.discussions(utilisateur);
  }

  @Get('non-lus')
  nonLus(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.discussion.nonLusCabinet(utilisateur);
  }
}

// Le cabinet : la discussion avec un client
@Roles('RESPONSABLE', 'COMPTABLE')
@Controller('dossiers/:dossierId/discussion')
export class DiscussionDossierController {
  constructor(private readonly discussion: DiscussionService) {}

  @Get()
  lire(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
  ) {
    return this.discussion.lirePourCabinet(utilisateur, dossierId);
  }

  @Post()
  ecrire(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: MessageDto,
  ) {
    return this.discussion.ecrireDuCabinet(utilisateur, dossierId, dto);
  }
}

// L'entreprise : la discussion avec son cabinet
@Roles('PME')
@Controller('ma-discussion')
export class MaDiscussionController {
  constructor(private readonly discussion: DiscussionService) {}

  @Get()
  lire(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.discussion.lirePourEntreprise(utilisateur);
  }

  @Get('non-lus')
  nonLus(@UtilisateurCourant() utilisateur: ChargeJeton) {
    return this.discussion.nonLusEntreprise(utilisateur);
  }

  @Post()
  ecrire(
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Body() dto: MessageDto,
  ) {
    return this.discussion.ecrireDeLEntreprise(utilisateur, dto);
  }
}
