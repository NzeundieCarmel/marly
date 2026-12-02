import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class NoteConseilDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(2000, {
    message: 'Le commentaire fait 2000 caractères au maximum',
  })
  commentaire?: string;

  @IsBoolean()
  publiee!: boolean;
}
