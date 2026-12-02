import { Module } from '@nestjs/common';
import { ComptabiliteModule } from '../comptabilite/comptabilite.module';
import { PaieController } from './paie.controller';
import { PaieService } from './paie.service';

@Module({
  imports: [ComptabiliteModule],
  controllers: [PaieController],
  providers: [PaieService],
})
export class PaieModule {}
