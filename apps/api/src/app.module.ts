import { MessagerieModule } from './messagerie/messagerie.module';
import { FacturationModule } from './facturation/facturation.module';
import { RattachementsModule } from './rattachements/rattachements.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { ComptabiliteModule } from './comptabilite/comptabilite.module';
import { ExportsModule } from './exports/exports.module';
import { DossiersModule } from './dossiers/dossiers.module';
import { PrismaModule } from './prisma/prisma.module';
import { SanteModule } from './sante/sante.module';
import { TableauDeBordModule } from './tableau-de-bord/tableau-de-bord.module';
import { AuditModule } from './audit/audit.module';
import { FiscalModule } from './fiscal/fiscal.module';
import { HonorairesModule } from './honoraires/honoraires.module';
import { ConseilModule } from './conseil/conseil.module';
import { PaieModule } from './paie/paie.module';
import { DiscussionModule } from './discussion/discussion.module';
import { AvisModule } from './avis/avis.module';
import { BanqueModule } from './banque/banque.module';
import { LettrageModule } from './lettrage/lettrage.module';
import { TempsModule } from './temps/temps.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    MessagerieModule,
    SanteModule,
    AuthModule,
    DossiersModule,
    ComptabiliteModule,
    ExportsModule,
    TableauDeBordModule,
    RattachementsModule,
    FacturationModule,
    AuditModule,
    FiscalModule,
    HonorairesModule,
    ConseilModule,
    PaieModule,
    DiscussionModule,
    AvisModule,
    BanqueModule,
    LettrageModule,
    TempsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
