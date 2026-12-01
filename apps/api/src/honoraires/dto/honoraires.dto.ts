import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MODES_REGLEMENT } from '../../facturation/dto/reglement.dto';

export const PERIODICITES = ['MENSUELLE', 'TRIMESTRIELLE', 'ANNUELLE'] as const;

export class LettreMissionDto {
  @Type(() => Number)
  @IsInt({ message: 'Les honoraires sont un nombre entier de FCFA' })
  @Min(1, { message: 'Indiquez le montant des honoraires' })
  @Max(2_000_000_000)
  montantHt!: number;

  @IsIn(PERIODICITES, { message: 'Périodicité invalide' })
  periodicite!: (typeof PERIODICITES)[number];

  @IsBoolean()
  avecTva!: boolean;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500, { message: '500 caractères au maximum pour les missions' })
  missions?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date de début invalide' })
  dateDebut!: string;
}

export class EncaissementDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date du règlement invalide' })
  date!: string;

  @Type(() => Number)
  @IsInt({ message: 'Le montant doit être un nombre entier de FCFA' })
  @Min(1, { message: 'Le montant doit être supérieur à zéro' })
  @Max(2_000_000_000)
  montant!: number;

  @IsIn(MODES_REGLEMENT, { message: 'Mode de règlement invalide' })
  mode!: (typeof MODES_REGLEMENT)[number];
}
