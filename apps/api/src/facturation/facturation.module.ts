import { Module } from '@nestjs/common';
import { GrandLivreService } from '../comptabilite/grand-livre.service';
import { DossiersModule } from '../dossiers/dossiers.module';
import { StockModule } from '../stock/stock.module';
import { DevisController } from './devis.controller';
import { DevisService } from './devis.service';
import { FacturationController } from './facturation.controller';
import { FacturationService } from './facturation.service';
import { FacturesPubliquesController } from './factures-publiques.controller';
import { FacturesController } from './factures.controller';
import { FacturesService } from './factures.service';
import { ReglementsController } from './reglements.controller';
import { ReglementsService } from './reglements.service';

@Module({
  // Le grand livre sert aux écritures d'encaissement des règlements de factures
  imports: [StockModule, DossiersModule],
  controllers: [
    FacturationController,
    FacturesController,
    FacturesPubliquesController,
    ReglementsController,
    DevisController,
  ],
  providers: [
    FacturationService,
    FacturesService,
    ReglementsService,
    DevisService,
    GrandLivreService,
  ],
  exports: [FacturesService],
})
export class FacturationModule {}
