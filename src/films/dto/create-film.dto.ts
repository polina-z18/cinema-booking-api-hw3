import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsPositive, IsString } from 'class-validator';

export class CreateFilmDto {
  @ApiProperty({ example: 'Inception' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 148, minimum: 1 })
  @IsInt()
  @IsPositive()
  durationMinutes: number;

  @ApiProperty({ example: 2010 })
  @IsInt()
  releaseYear: number;
}
