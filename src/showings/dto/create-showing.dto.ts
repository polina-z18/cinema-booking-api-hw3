import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsISO8601, IsMongoId, IsPositive } from 'class-validator';

export class CreateShowingDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d1', description: '24-character ObjectId string' })
  @IsMongoId({ message: 'filmId must be a valid 24-character hexadecimal ObjectId' })
  filmId: string;

  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d2', description: '24-character ObjectId string' })
  @IsMongoId({ message: 'hallId must be a valid 24-character hexadecimal ObjectId' })
  hallId: string;

  @ApiProperty({ example: '2027-06-01T18:00:00.000Z', description: 'Future ISO 8601 date-time string' })
  @IsISO8601({ strict: true }, { message: 'startsAt must be a valid ISO 8601 date string' })
  startsAt: string;

  @ApiProperty({ example: 12500, description: 'Ticket price in kopecks (positive integer)', minimum: 1 })
  @IsInt()
  @IsPositive()
  price: number;
}
