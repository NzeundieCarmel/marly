import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const MODES_CAISSE = ['ESPECES', 'MTN_MOMO', 'ORANGE_MONEY'] as const;
const MONTANT_MAX = 2_000_000_000;

export class OuvertureDto {
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  fondInitial!: number;

  // Personne qui tient la caisse, tapée librement
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 60, {
    message: 'Indiquez le nom de la personne (2 à 60 caractères)',
  })
  nom!: string;
}

export class ClotureDto {
  @IsInt()
  @Min(0)
  @Max(MONTANT_MAX)
  especesComptees!: number;

  // Personne qui tient la caisse, tapée librement
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 60, {
    message: 'Indiquez le nom de la personne (2 à 60 caractères)',
  })
  nom!: string;
}

export class LigneVenteDto {
  @IsString()
  @Length(1, 40)
  articleId!: string;

  @IsInt()
  @Min(1)
  @Max(100_000)
  quantite!: number;

  // Prix négocié au comptoir, TTC ; absent : le prix de la fiche article
  @IsOptional()
  @IsInt({ message: 'Le prix doit être un nombre entier de FCFA' })
  @Min(0)
  @Max(100_000_000)
  prixUnitaire?: number;
}

export class VenteDto {
  @ValidateNested({ each: true })
  @Type(() => LigneVenteDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  lignes!: LigneVenteDto[];

  @IsIn(MODES_CAISSE, { message: 'Mode : ESPECES, MTN_MOMO ou ORANGE_MONEY' })
  mode!: (typeof MODES_CAISSE)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MONTANT_MAX)
  montantRecu?: number;
}

export const NATURES_MOUVEMENT = [
  'DEPENSE',
  'APPORT',
  'RETRAIT_GERANT',
  'VERSEMENT_BANQUE',
  'RETRAIT_BANQUE',
] as const;

// Comptes de charges proposés pour une dépense payée en espèces (SYSCOHADA révisé)
export const COMPTES_DEPENSE = [
  '618',
  '6053',
  '6055',
  '624',
  '628',
  '631',
  '658',
] as const;

export class MouvementCaisseDto {
  @IsIn(NATURES_MOUVEMENT, { message: 'Type de mouvement inconnu' })
  nature!: (typeof NATURES_MOUVEMENT)[number];

  @IsOptional()
  @IsIn(COMPTES_DEPENSE, { message: 'Type de dépense inconnu' })
  compte?: (typeof COMPTES_DEPENSE)[number];

  @IsInt({ message: 'Le montant doit être un nombre entier de FCFA' })
  @Min(1, { message: 'Le montant doit être supérieur à zéro' })
  @Max(MONTANT_MAX)
  montant!: number;

  @IsString()
  @Length(2, 120, { message: 'Indiquez le motif (2 à 120 caractères)' })
  libelle!: string;
}
