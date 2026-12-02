import { Module } from '@nestjs/common';
import { ConseilController, MonConseilController } from './conseil.controller';
import { ConseilService } from './conseil.service';

@Module({
  controllers: [ConseilController, MonConseilController],
  providers: [ConseilService],
})
export class ConseilModule {}
