import { Module } from '@nestjs/common';
import { HonorairesController } from './honoraires.controller';
import { HonorairesService } from './honoraires.service';

@Module({
  controllers: [HonorairesController],
  providers: [HonorairesService],
})
export class HonorairesModule {}
