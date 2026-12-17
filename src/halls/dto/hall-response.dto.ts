import { ApiProperty } from '@nestjs/swagger';
import { HallSeatCoordinate } from '../hall-seats.helper';
import { HallDocument } from '../schemas/hall.schema';

export class HallSeatDto {
  @ApiProperty({ example: 1 })
  row: number;

  @ApiProperty({ example: 1 })
  seat: number;
}

export class HallResponseDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d2', description: '24-character ObjectId string' })
  id: string;

  @ApiProperty({ example: 'Red Hall' })
  name: string;

  @ApiProperty({ example: 5 })
  rows: number;

  @ApiProperty({ example: 10 })
  seatsPerRow: number;

  static fromDocument(hall: HallDocument): HallResponseDto {
    const dto = new HallResponseDto();
    dto.id = hall._id.toString();
    dto.name = hall.name;
    dto.rows = hall.rows;
    dto.seatsPerRow = hall.seatsPerRow;
    return dto;
  }
}

export class HallDetailsResponseDto extends HallResponseDto {
  @ApiProperty({ type: [HallSeatDto] })
  seats: HallSeatDto[];

  static fromDocumentWithSeats(
    hall: HallDocument,
    seats: HallSeatCoordinate[],
  ): HallDetailsResponseDto {
    const dto = new HallDetailsResponseDto();
    dto.id = hall._id.toString();
    dto.name = hall.name;
    dto.rows = hall.rows;
    dto.seatsPerRow = hall.seatsPerRow;
    dto.seats = seats;
    return dto;
  }
}
