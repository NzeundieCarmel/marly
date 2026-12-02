import { Module } from '@nestjs/common';
import { AvisService } from './avis.service';

// E-mails de prévenance : nouveaux messages et relances de pièces
@Module({
  providers: [AvisService],
})
export class AvisModule {}
