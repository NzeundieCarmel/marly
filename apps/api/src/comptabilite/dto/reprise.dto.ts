import { Type } from 'class-transformer';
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

// Plafond des montants enregistrés en base (entier 32 bits)
const MONTANT_MAX = 2_000_000_000;

export class LigneRepriseDto {
  @IsString()
  @Matches(/^\d{2,12}$/, { message: 'Numéro de compte invalide' })
  compte!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  intitule?: string;

  @IsInt()
  @Min(0)
  @Max(MONTANT_MAX)
  debit!: number;

  @IsInt()
  @Min(0)
  @Max(MONTANT_MAX)
  credit!: number;
}

export class RepriseDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date attendue au format AAAA-MM-JJ',
  })
  date!: string;

  @IsArray()
  @ArrayMinSize(2, { message: 'La balance compte au moins deux comptes' })
  @ArrayMaxSize(1500, { message: '1 500 comptes au plus' })
  @ValidateNested({ each: true })
  @Type(() => LigneRepriseDto)
  lignes!: LigneRepriseDto[];
}
