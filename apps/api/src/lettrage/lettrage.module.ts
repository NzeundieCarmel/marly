import { Module } from '@nestjs/common';
import { LettrageController } from './lettrage.controller';
import { LettrageService } from './lettrage.service';

@Module({
  controllers: [LettrageController],
  providers: [LettrageService],
})
export class LettrageModule {}
