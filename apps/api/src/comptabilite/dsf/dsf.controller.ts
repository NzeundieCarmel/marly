import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import type { ChargeJeton } from '../../auth/auth.service';
import { Roles } from '../../auth/roles.decorator';
import { UtilisateurCourant } from '../../auth/utilisateur-courant.decorator';
import { DsfService } from './dsf.service';

const TYPE_XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('dossiers/:dossierId/dsf')
export class DsfController {
  constructor(private readonly dsf: DsfService) {}

  @Roles('RESPONSABLE', 'COMPTABLE')
  @Get()
  async telecharger(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() utilisateur: ChargeJeton,
    @Query('annee') annee?: string,
  ): Promise<StreamableFile> {
    const n = Number(annee);
    const choisie =
      Number.isInteger(n) && n >= 2000 && n <= 2100
        ? n
        : new Date().getUTCFullYear() - 1;
    const fichier = await this.dsf.generer(dossierId, utilisateur, choisie);
    return new StreamableFile(fichier.contenu, {
      type: TYPE_XLSX,
      disposition: `attachment; filename="${fichier.nom}"`,
      length: fichier.contenu.length,
    });
  }
}
