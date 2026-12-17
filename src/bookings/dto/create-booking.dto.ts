import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsObject,
  IsPositive,
  ValidateNested,
} from 'class-validator';

export class BookingSeatInputDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @IsPositive()
  row: number;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @IsPositive()
  seat: number;
}

export class CreateBookingDto {
  @ApiProperty({ type: [BookingSeatInputDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BookingSeatInputDto)
  seats: BookingSeatInputDto[];
}
