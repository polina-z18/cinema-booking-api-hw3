import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateShowingDto } from './dto/create-showing.dto';
import {
  ShowingResponseDto,
  ShowingSeatResponseDto,
  ShowingsPaginatedResponseDto,
} from './dto/showing-response.dto';
import { ShowingsQueryDto } from './dto/showings-query.dto';
import { ShowingsService } from './showings.service';

@ApiTags('showings')
@Controller('showings')
export class ShowingsController {
  constructor(private readonly showingsService: ShowingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a showing and initialize hall seats' })
  @ApiCreatedResponse({ type: ShowingResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid payload, invalid ObjectId format, past startsAt, or referenced film/hall missing',
  })
  create(@Body() dto: CreateShowingDto): Promise<ShowingResponseDto> {
    return this.showingsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get paginated, filtered, and sorted showings' })
  @ApiOkResponse({ type: ShowingsPaginatedResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters or filmId ObjectId format' })
  findAll(@Query() query: ShowingsQueryDto): Promise<ShowingsPaginatedResponseDto> {
    return this.showingsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a showing by id' })
  @ApiParam({ name: 'id', description: '24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d3' })
  @ApiOkResponse({ type: ShowingResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid ObjectId format' })
  @ApiNotFoundResponse({ description: 'Showing not found' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<ShowingResponseDto> {
    return this.showingsService.findOne(id);
  }

  @Get(':id/seats')
  @ApiOperation({ summary: 'Get all seats for a showing with booking status' })
  @ApiParam({ name: 'id', description: '24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d3' })
  @ApiOkResponse({ type: [ShowingSeatResponseDto] })
  @ApiBadRequestResponse({ description: 'Invalid ObjectId format' })
  @ApiNotFoundResponse({ description: 'Showing not found' })
  findSeats(@Param('id', ParseObjectIdPipe) id: string): Promise<ShowingSeatResponseDto[]> {
    return this.showingsService.findSeats(id);
  }
}
