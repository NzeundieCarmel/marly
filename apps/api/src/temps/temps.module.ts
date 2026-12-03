import { Module } from '@nestjs/common';
import { RentabiliteController, TempsController } from './temps.controller';
import { TempsService } from './temps.service';

@Module({
  controllers: [TempsController, RentabiliteController],
  providers: [TempsService],
})
export class TempsModule {}
