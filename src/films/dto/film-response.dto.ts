import { ApiProperty } from '@nestjs/swagger';
import { FilmDocument } from '../schemas/film.schema';

export class FilmResponseDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d1', description: '24-character ObjectId string' })
  id: string;

  @ApiProperty({ example: 'Inception' })
  title: string;

  @ApiProperty({ example: 148 })
  durationMinutes: number;

  @ApiProperty({ example: 2010 })
  releaseYear: number;

  static fromDocument(film: FilmDocument): FilmResponseDto {
    const dto = new FilmResponseDto();
    dto.id = film._id.toString();
    dto.title = film.title;
    dto.durationMinutes = film.durationMinutes;
    dto.releaseYear = film.releaseYear;
    return dto;
  }
}
