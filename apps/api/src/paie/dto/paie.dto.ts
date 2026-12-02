import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const nettoyer = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const MONTANT_MAX = 100_000_000;

export class SalarieDto {
  @Transform(nettoyer)
  @IsString()
  @Length(2, 80, { message: 'Le nom fait entre 2 et 80 caractères' })
  nom!: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @MaxLength(80)
  poste?: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @MaxLength(30)
  matricule?: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @MaxLength(30)
  numeroCnps?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date d’embauche attendue au format AAAA-MM-JJ',
  })
  dateEmbauche!: string;

  @IsInt({ message: 'Le salaire de base est un nombre entier de FCFA' })
  @Min(1)
  @Max(MONTANT_MAX)
  salaireBase!: number;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class BulletinDto {
  @IsString()
  salarieId!: string;

  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Mois attendu : AAAA-MM' })
  periode!: string;

  @IsInt()
  @Min(0)
  @Max(MONTANT_MAX)
  primes!: number;

  @IsInt()
  @Min(0)
  @Max(MONTANT_MAX)
  indemnites!: number;
}

export class ParametresPaieDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(20)
  tauxPrestationsFamiliales!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(20)
  tauxAccidentsTravail!: number;
}
