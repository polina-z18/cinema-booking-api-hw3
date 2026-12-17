import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { BookingsService } from './bookings.service';
import { BookingResponseDto } from './dto/booking-response.dto';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiTags('bookings')
@Controller()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('bookings')
  @ApiOperation({ summary: 'Get all bookings across all showings' })
  @ApiOkResponse({ type: [BookingResponseDto] })
  findAll(): Promise<BookingResponseDto[]> {
    return this.bookingsService.findAll();
  }

  @Post('showings/:id/bookings')
  @ApiOperation({ summary: 'Book one or more seats for a showing' })
  @ApiParam({ name: 'id', description: 'Showing 24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d3' })
  @ApiCreatedResponse({ type: BookingResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid ObjectId format, empty/malformed seats, duplicate seats, or seat outside hall bounds',
  })
  @ApiNotFoundResponse({ description: 'Showing not found' })
  @ApiConflictResponse({ description: 'One or more requested seats are already booked' })
  create(
    @Param('id', ParseObjectIdPipe) showingId: string,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingResponseDto> {
    return this.bookingsService.create(showingId, dto);
  }

  @Get('showings/:id/bookings')
  @ApiOperation({ summary: 'Get all bookings for a specific showing' })
  @ApiParam({ name: 'id', description: 'Showing 24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d3' })
  @ApiOkResponse({ type: [BookingResponseDto] })
  @ApiBadRequestResponse({ description: 'Invalid ObjectId format' })
  @ApiNotFoundResponse({ description: 'Showing not found' })
  findByShowing(@Param('id', ParseObjectIdPipe) showingId: string): Promise<BookingResponseDto[]> {
    return this.bookingsService.findByShowing(showingId);
  }

  @Delete('bookings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a booking and free its seats' })
  @ApiParam({ name: 'id', description: 'Booking 24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d4' })
  @ApiNoContentResponse({ description: 'Booking cancelled and seats freed' })
  @ApiBadRequestResponse({ description: 'Invalid ObjectId format' })
  @ApiNotFoundResponse({ description: 'Booking not found' })
  remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.bookingsService.remove(id);
  }
}
