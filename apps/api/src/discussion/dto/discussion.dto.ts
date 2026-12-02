import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class MessageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 2000, { message: 'Le message fait entre 1 et 2000 caractères' })
  texte!: string;
}
