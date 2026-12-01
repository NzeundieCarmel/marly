import { Module } from '@nestjs/common';
import { DemandesController } from './demandes.controller';
import { DemandesService } from './demandes.service';
import { DossiersController } from './dossiers.controller';
import { DossiersService } from './dossiers.service';
import { PiecesService } from './pieces.service';
import { GestionDossiersController } from './gestion-dossiers.controller';
import { GestionDossiersService } from './gestion-dossiers.service';
import { PiecesAttenduesController } from './pieces-attendues.controller';
import { PiecesAttenduesService } from './pieces-attendues.service';
import { RelancesService } from './relances.service';

@Module({
  controllers: [
    DossiersController,
    DemandesController,
    GestionDossiersController,
    PiecesAttenduesController,
  ],
  providers: [
    DossiersService,
    PiecesService,
    DemandesService,
    GestionDossiersService,
    PiecesAttenduesService,
    RelancesService,
  ],
  exports: [DossiersService],
})
export class DossiersModule {}
