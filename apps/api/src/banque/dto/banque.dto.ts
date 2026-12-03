import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const MONTANT_MAX = 2_000_000_000;

const texte = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class LigneReleveDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date attendue au format AAAA-MM-JJ',
  })
  date!: string;

  @Transform(texte)
  @IsString()
  @MaxLength(200)
  libelle!: string;

  // Positif : entrée d'argent sur le compte ; négatif : sortie
  @IsInt()
  @Min(-MONTANT_MAX)
  @Max(MONTANT_MAX)
  montant!: number;
}

export class ImportReleveDto {
  // Compte de trésorerie du relevé : banque (52…) ou monnaie électronique (55…)
  @Matches(/^5[25]\d{0,8}$/, {
    message:
      'Le compte doit être un compte de banque (52…) ou de monnaie électronique (55…)',
  })
  compte!: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(80)
  banque?: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(120)
  nomFichier?: string;

  @IsOptional()
  @IsInt()
  @Min(-MONTANT_MAX)
  @Max(MONTANT_MAX)
  soldeFinal?: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Le relevé ne contient aucune ligne' })
  @ArrayMaxSize(2000, { message: '2 000 lignes au plus par import' })
  @ValidateNested({ each: true })
  @Type(() => LigneReleveDto)
  lignes!: LigneReleveDto[];
}

export class PasserLigneDto {
  @Matches(/^[1-8]\d{1,9}$/, { message: 'Numéro de compte invalide' })
  compte!: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(120)
  libelle?: string;
}
