import { ApiProperty } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { ShowingDocument } from '../schemas/showing.schema';

interface PopulatedFilm {
  _id: Types.ObjectId;
  title: string;
}

interface PopulatedHall {
  _id: Types.ObjectId;
  name: string;
}

export class ShowingResponseDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d3', description: '24-character ObjectId string' })
  id: string;

  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d1', description: '24-character ObjectId string' })
  filmId: string;

  @ApiProperty({ example: 'Inception' })
  filmTitle: string;

  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d2', description: '24-character ObjectId string' })
  hallId: string;

  @ApiProperty({ example: 'Red Hall' })
  hallName: string;

  @ApiProperty({ example: '2027-06-01T18:00:00.000Z' })
  startsAt: Date;

  @ApiProperty({ example: 12500, description: 'Ticket price in kopecks' })
  price: number;

  static fromPopulated(showing: ShowingDocument): ShowingResponseDto {
    const film = showing.film as unknown as PopulatedFilm;
    const hall = showing.hall as unknown as PopulatedHall;
    const dto = new ShowingResponseDto();
    dto.id = showing._id.toString();
    dto.filmId = film._id.toString();
    dto.filmTitle = film.title;
    dto.hallId = hall._id.toString();
    dto.hallName = hall.name;
    dto.startsAt = showing.startsAt;
    dto.price = showing.price;
    return dto;
  }

  static fromParts(
    showing: ShowingDocument,
    film: { _id: Types.ObjectId; title: string },
    hall: { _id: Types.ObjectId; name: string },
  ): ShowingResponseDto {
    const dto = new ShowingResponseDto();
    dto.id = showing._id.toString();
    dto.filmId = film._id.toString();
    dto.filmTitle = film.title;
    dto.hallId = hall._id.toString();
    dto.hallName = hall.name;
    dto.startsAt = showing.startsAt;
    dto.price = showing.price;
    return dto;
  }
}

export class ShowingsPaginatedResponseDto {
  @ApiProperty({ type: [ShowingResponseDto] })
  items: ShowingResponseDto[];

  @ApiProperty({ example: 4 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;
}

export class ShowingSeatResponseDto {
  @ApiProperty({ example: 1 })
  row: number;

  @ApiProperty({ example: 1 })
  seat: number;

  @ApiProperty({ example: false })
  isBooked: boolean;
}
