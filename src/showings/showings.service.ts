import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, SortOrder, Types } from 'mongoose';
import { Film, FilmDocument } from '../films/schemas/film.schema';
import { generateHallSeats } from '../halls/hall-seats.helper';
import { Hall, HallDocument } from '../halls/schemas/hall.schema';
import { CreateShowingDto } from './dto/create-showing.dto';
import {
  ShowingResponseDto,
  ShowingSeatResponseDto,
  ShowingsPaginatedResponseDto,
} from './dto/showing-response.dto';
import { ShowingsQueryDto } from './dto/showings-query.dto';
import { Showing, ShowingDocument } from './schemas/showing.schema';

@Injectable()
export class ShowingsService {
  constructor(
    @InjectModel(Showing.name) private readonly showingModel: Model<ShowingDocument>,
    @InjectModel(Film.name) private readonly filmModel: Model<FilmDocument>,
    @InjectModel(Hall.name) private readonly hallModel: Model<HallDocument>,
  ) {}

  async create(dto: CreateShowingDto): Promise<ShowingResponseDto> {
    const startsAt = new Date(dto.startsAt);
    if (Number.isNaN(startsAt.getTime())) {
      throw new BadRequestException('startsAt must be a valid ISO 8601 date string');
    }
    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('startsAt must be in the future');
    }

    const [film, hall] = await Promise.all([
      this.filmModel.findById(dto.filmId).exec(),
      this.hallModel.findById(dto.hallId).exec(),
    ]);

    if (!film) {
      throw new BadRequestException(`Film with id "${dto.filmId}" not found`);
    }
    if (!hall) {
      throw new BadRequestException(`Hall with id "${dto.hallId}" not found`);
    }

    const seats = generateHallSeats(hall.rows, hall.seatsPerRow).map((coordinate) => ({
      row: coordinate.row,
      seat: coordinate.seat,
      bookingId: null,
    }));

    const created = await this.showingModel.create({
      film: film._id,
      hall: hall._id,
      startsAt,
      price: dto.price,
      seats,
      bookings: [],
    });

    return ShowingResponseDto.fromParts(created, film, hall);
  }

  async findAll(query: ShowingsQueryDto): Promise<ShowingsPaginatedResponseDto> {
    const filter: FilterQuery<ShowingDocument> = {};

    if (query.filmId) {
      filter.film = new Types.ObjectId(query.filmId);
    }

    if (query.date) {
      const { startOfDay, nextDayStart } = this.parseDateRange(query.date);
      filter.startsAt = { $gte: startOfDay, $lt: nextDayStart };
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sortDirection: SortOrder = query.sort === 'desc' ? -1 : 1;

    const [showings, total] = await Promise.all([
      this.showingModel
        .find(filter)
        .select('-seats -bookings')
        .sort({ startsAt: sortDirection, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('film', 'title')
        .populate('hall', 'name')
        .exec(),
      this.showingModel.countDocuments(filter).exec(),
    ]);

    return {
      items: showings.map((showing) => ShowingResponseDto.fromPopulated(showing)),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string): Promise<ShowingResponseDto> {
    const showing = await this.showingModel
      .findById(id)
      .select('-seats -bookings')
      .populate('film', 'title')
      .populate('hall', 'name')
      .exec();

    if (!showing) {
      throw new NotFoundException(`Showing with id "${id}" not found`);
    }

    return ShowingResponseDto.fromPopulated(showing);
  }

  async findSeats(id: string): Promise<ShowingSeatResponseDto[]> {
    const showing = await this.showingModel.findById(id).select('seats').exec();
    if (!showing) {
      throw new NotFoundException(`Showing with id "${id}" not found`);
    }

    return showing.seats.map((seat) => ({
      row: seat.row,
      seat: seat.seat,
      isBooked: seat.bookingId !== null,
    }));
  }

  private parseDateRange(dateStr: string): { startOfDay: Date; nextDayStart: Date } {
    const [yearStr, monthStr, dayStr] = dateStr.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const startOfDay = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    if (
      startOfDay.getUTCFullYear() !== year ||
      startOfDay.getUTCMonth() !== month - 1 ||
      startOfDay.getUTCDate() !== day
    ) {
      throw new BadRequestException(`Invalid calendar date "${dateStr}". Expected YYYY-MM-DD`);
    }

    const nextDayStart = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));
    return { startOfDay, nextDayStart };
  }
}
