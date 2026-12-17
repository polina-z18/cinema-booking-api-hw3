import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Showing, ShowingDocument } from '../showings/schemas/showing.schema';
import { CreateHallDto } from './dto/create-hall.dto';
import { HallDetailsResponseDto, HallResponseDto } from './dto/hall-response.dto';
import { generateHallSeats } from './hall-seats.helper';
import { Hall, HallDocument } from './schemas/hall.schema';

@Injectable()
export class HallsService {
  constructor(
    @InjectModel(Hall.name) private readonly hallModel: Model<HallDocument>,
    @InjectModel(Showing.name) private readonly showingModel: Model<ShowingDocument>,
  ) {}

  async create(dto: CreateHallDto): Promise<HallResponseDto> {
    try {
      const created = await this.hallModel.create(dto);
      return HallResponseDto.fromDocument(created);
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
        throw new ConflictException(`Hall with name "${dto.name}" already exists`);
      }
      throw error;
    }
  }

  async findAll(): Promise<HallResponseDto[]> {
    const halls = await this.hallModel.find().exec();
    return halls.map((hall) => HallResponseDto.fromDocument(hall));
  }

  async findOne(id: string): Promise<HallDetailsResponseDto> {
    const hall = await this.hallModel.findById(id).exec();
    if (!hall) {
      throw new NotFoundException(`Hall with id "${id}" not found`);
    }
    const seats = generateHallSeats(hall.rows, hall.seatsPerRow);
    return HallDetailsResponseDto.fromDocumentWithSeats(hall, seats);
  }

  async remove(id: string): Promise<void> {
    const hall = await this.hallModel.findById(id).exec();
    if (!hall) {
      throw new NotFoundException(`Hall with id "${id}" not found`);
    }
    const hasShowings = await this.showingModel.exists({ hall: new Types.ObjectId(id) });
    if (hasShowings) {
      throw new ConflictException(`Cannot delete hall "${id}" because it has scheduled showings`);
    }
    await this.hallModel.deleteOne({ _id: hall._id }).exec();
  }
}
