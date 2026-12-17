import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsPositive, IsString } from 'class-validator';

export class CreateHallDto {
  @ApiProperty({ example: 'Red Hall' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 5, minimum: 1 })
  @IsInt()
  @IsPositive()
  rows: number;

  @ApiProperty({ example: 10, minimum: 1 })
  @IsInt()
  @IsPositive()
  seatsPerRow: number;
}
