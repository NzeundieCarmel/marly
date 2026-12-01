import { Module } from '@nestjs/common';
import {
  FicheCabinetController,
  MesHonorairesController,
} from './autres.controller';
import { HonorairesController } from './honoraires.controller';
import { HonorairesService } from './honoraires.service';

@Module({
  controllers: [
    HonorairesController,
    MesHonorairesController,
    FicheCabinetController,
  ],
  providers: [HonorairesService],
})
export class HonorairesModule {}
