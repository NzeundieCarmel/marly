import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  Length,
  ValidateIf,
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

const texte = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const code = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : value;

// Coordonnées du cabinet, reprises sur ses factures d'honoraires ; un champ vide efface la valeur
export class FicheCabinetDto {
  @Transform(texte)
  @IsString()
  @Length(2, 120, {
    message: 'Le nom du cabinet doit faire entre 2 et 120 caractères',
  })
  nom!: string;

  @Transform(code)
  @ValidateIf((o: FicheCabinetDto) => Boolean(o.niu))
  @IsString()
  @Matches(/^[A-Z]\d{12}[A-Z]$/, {
    message:
      'Le NIU doit avoir 14 caractères : une lettre, 12 chiffres, une lettre (ex. : M012345678901A)',
  })
  niu?: string;

  @IsOptional()
  @Transform(code)
  @IsString()
  @MaxLength(40, { message: 'Le RCCM doit faire 40 caractères au maximum' })
  rccm?: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(80)
  ville?: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(200, { message: "L'adresse doit faire 200 caractères au maximum" })
  adresse?: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(30)
  telephone?: string;

  @Transform(texte)
  @ValidateIf((o: FicheCabinetDto) => Boolean(o.email))
  @IsEmail({}, { message: 'Adresse e-mail invalide' })
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(80)
  banque?: string;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(60)
  compte?: string;
}
