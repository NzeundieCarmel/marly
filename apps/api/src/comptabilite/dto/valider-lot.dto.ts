import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  Length,
} from 'class-validator';

export class ValiderLotDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choisissez au moins une pièce' })
  @ArrayMaxSize(100, { message: '100 pièces au plus par envoi' })
  @IsString({ each: true })
  @Length(1, 40, { each: true })
  ids!: string[];
}
