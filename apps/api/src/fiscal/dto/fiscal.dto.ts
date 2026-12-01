import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const TYPES_OBLIGATION = ['MENSUELLE', 'CNPS', 'DSF', 'IGS'] as const;
export const CENTRES = ['DGE', 'CIME', 'CDI'] as const;

export class MarquerDeclareeDto {
  @IsString()
  dossierId!: string;

  @IsIn(TYPES_OBLIGATION, { message: 'Type de déclaration inconnu' })
  type!: (typeof TYPES_OBLIGATION)[number];

  @Matches(/^\d{4}(-\d{2})?$/, { message: 'Période invalide' })
  periode!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Le montant doit être un nombre entier de FCFA' })
  @Min(0)
  @Max(2_000_000_000)
  montant?: number;
}

export class ParametresFiscauxDto {
  @IsOptional()
  @IsIn(CENTRES, { message: 'Le centre des impôts doit être DGE, CIME ou CDI' })
  centreImpots?: (typeof CENTRES)[number];

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Le taux d’acompte doit être un nombre' })
  @Min(0, { message: 'Le taux d’acompte ne peut pas être négatif' })
  @Max(20, { message: 'Le taux d’acompte ne peut pas dépasser 20 %' })
  tauxAcompte?: number;
}
