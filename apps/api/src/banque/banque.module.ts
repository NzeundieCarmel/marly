import { Module } from '@nestjs/common';
import { ComptabiliteModule } from '../comptabilite/comptabilite.module';
import { BanqueController } from './banque.controller';
import { BanqueService } from './banque.service';

@Module({
  imports: [ComptabiliteModule],
  controllers: [BanqueController],
  providers: [BanqueService],
})
export class BanqueModule {}
