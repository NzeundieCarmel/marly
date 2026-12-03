import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const TACHES = [
  'SAISIE',
  'REVISION',
  'PAIE',
  'FISCAL',
  'CONSEIL',
  'AUTRE',
] as const;
export type Tache = (typeof TACHES)[number];

const texte = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class TempsDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date attendue au format AAAA-MM-JJ',
  })
  date!: string;

  // De 5 minutes à 12 heures par saisie
  @IsInt()
  @Min(5, { message: 'Durée trop courte : 5 minutes au moins' })
  @Max(720, { message: 'Durée trop longue : 12 heures au plus par saisie' })
  minutes!: number;

  @IsIn(TACHES, { message: 'Tâche inconnue' })
  tache!: Tache;

  @IsOptional()
  @Transform(texte)
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class CoutHoraireDto {
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  coutHoraire!: number;
}
