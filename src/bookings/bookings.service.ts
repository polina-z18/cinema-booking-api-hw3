import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Showing, ShowingDocument } from '../showings/schemas/showing.schema';
import { BookingResponseDto } from './dto/booking-response.dto';
import { CreateBookingDto } from './dto/create-booking.dto';

interface PopulatedHallBounds {
  rows: number;
  seatsPerRow: number;
}

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Showing.name) private readonly showingModel: Model<ShowingDocument>,
  ) {}

  async create(showingId: string, dto: CreateBookingDto): Promise<BookingResponseDto> {
    const seenSeats = new Set<string>();
    for (const item of dto.seats) {
      const key = `${item.row}:${item.seat}`;
      if (seenSeats.has(key)) {
        throw new BadRequestException(
          `Duplicate seat in request: row ${item.row}, seat ${item.seat}`,
        );
      }
      seenSeats.add(key);
    }

    const showing = await this.showingModel
      .findById(showingId)
      .select('hall price')
      .populate('hall', 'rows seatsPerRow')
      .exec();

    if (!showing) {
      throw new NotFoundException(`Showing with id "${showingId}" not found`);
    }

    const hall = showing.hall as unknown as PopulatedHallBounds;
    for (const item of dto.seats) {
      if (item.row > hall.rows || item.seat > hall.seatsPerRow) {
        throw new BadRequestException(
          `Seat row ${item.row}, seat ${item.seat} exceeds hall dimensions (${hall.rows} rows, ${hall.seatsPerRow} seats per row)`,
        );
      }
    }

    const bookingId = new Types.ObjectId();
    const createdAt = new Date();
    const totalPrice = showing.price * dto.seats.length;
    const seatPairs = dto.seats.map((item) => ({ row: item.row, seat: item.seat }));

    const result = await this.showingModel
      .updateOne(
        {
          _id: new Types.ObjectId(showingId),
          $and: seatPairs.map((item) => ({
            seats: {
              $elemMatch: { row: item.row, seat: item.seat, bookingId: null },
            },
          })),
        },
        {
          $set: { 'seats.$[target].bookingId': bookingId },
          $push: {
            bookings: {
              _id: bookingId,
              seats: seatPairs,
              totalPrice,
              createdAt,
            },
          },
        },
        {
          arrayFilters: [
            {
              $or: seatPairs.map((item) => ({
                'target.row': item.row,
                'target.seat': item.seat,
              })),
            },
          ],
        },
      )
      .exec();

    if (result.matchedCount === 0) {
      throw new ConflictException('One or more requested seats are already booked');
    }

    return BookingResponseDto.fromSubdocument(showingId, {
      _id: bookingId,
      seats: seatPairs,
      totalPrice,
      createdAt,
    });
  }

  async findAll(): Promise<BookingResponseDto[]> {
    const showings = await this.showingModel
      .find({ 'bookings.0': { $exists: true } })
      .select('bookings')
      .exec();

    const result: BookingResponseDto[] = [];
    for (const showing of showings) {
      for (const booking of showing.bookings) {
        result.push(BookingResponseDto.fromSubdocument(showing._id, booking));
      }
    }
    return result;
  }

  async findByShowing(showingId: string): Promise<BookingResponseDto[]> {
    const showing = await this.showingModel.findById(showingId).select('bookings').exec();
    if (!showing) {
      throw new NotFoundException(`Showing with id "${showingId}" not found`);
    }
    return showing.bookings.map((booking) =>
      BookingResponseDto.fromSubdocument(showing._id, booking),
    );
  }

  async remove(bookingId: string): Promise<void> {
    const bookingObjectId = new Types.ObjectId(bookingId);
    const result = await this.showingModel
      .updateOne(
        { 'bookings._id': bookingObjectId },
        {
          $set: { 'seats.$[target].bookingId': null },
          $pull: { bookings: { _id: bookingObjectId } },
        },
        {
          arrayFilters: [{ 'target.bookingId': bookingObjectId }],
        },
      )
      .exec();

    if (result.matchedCount === 0) {
      throw new NotFoundException(`Booking with id "${bookingId}" not found`);
    }
  }
}
