import { ApiProperty } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Booking } from '../../showings/schemas/booking.schema';

export class BookingSeatResponseDto {
  @ApiProperty({ example: 1 })
  row: number;

  @ApiProperty({ example: 1 })
  seat: number;
}

export class BookingResponseDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d4', description: '24-character ObjectId string' })
  id: string;

  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d3', description: '24-character ObjectId string' })
  showingId: string;

  @ApiProperty({ type: [BookingSeatResponseDto] })
  seats: BookingSeatResponseDto[];

  @ApiProperty({ example: 25000, description: 'Total price in kopecks' })
  totalPrice: number;

  @ApiProperty({ example: '2026-12-17T16:00:00.000Z' })
  createdAt: Date;

  static fromSubdocument(showingId: Types.ObjectId | string, booking: Booking): BookingResponseDto {
    const dto = new BookingResponseDto();
    dto.id = booking._id.toString();
    dto.showingId = typeof showingId === 'string' ? showingId : showingId.toString();
    dto.seats = booking.seats.map((item) => ({ row: item.row, seat: item.seat }));
    dto.totalPrice = booking.totalPrice;
    dto.createdAt = booking.createdAt;
    return dto;
  }
}
