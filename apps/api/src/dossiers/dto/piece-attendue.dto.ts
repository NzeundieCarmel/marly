import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreerPieceAttendueDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Précisez la pièce attendue chaque mois' })
  @MaxLength(120, { message: '120 caractères au maximum' })
  description!: string;
}
