import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

const COMPTE_TIERS = /^4[0-3]\d{0,8}$/;

export class LettrerDto {
  @IsArray()
  @ArrayMinSize(2, { message: 'Choisis au moins deux lignes à lettrer' })
  @ArrayMaxSize(200, { message: '200 lignes au plus par lettrage' })
  @IsString({ each: true })
  mouvementIds!: string[];
}

export class DelettrerDto {
  @Matches(COMPTE_TIERS, { message: 'Compte de tiers invalide' })
  compte!: string;

  @Matches(/^[A-Z]{1,4}$/, { message: 'Lettre invalide' })
  lettre!: string;
}

export class LettrageAutoDto {
  @IsOptional()
  @Matches(COMPTE_TIERS, { message: 'Compte de tiers invalide' })
  compte?: string;
}
