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
import { CreateHallDto } from './dto/create-hall.dto';
import { HallDetailsResponseDto, HallResponseDto } from './dto/hall-response.dto';
import { HallsService } from './halls.service';

@ApiTags('halls')
@Controller('halls')
export class HallsController {
  constructor(private readonly hallsService: HallsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a hall' })
  @ApiCreatedResponse({ type: HallResponseDto })
  @ApiBadRequestResponse({ description: 'Missing required fields or invalid field types' })
  @ApiConflictResponse({ description: 'Hall with this name already exists' })
  create(@Body() dto: CreateHallDto): Promise<HallResponseDto> {
    return this.hallsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all halls' })
  @ApiOkResponse({ type: [HallResponseDto] })
  findAll(): Promise<HallResponseDto[]> {
    return this.hallsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a hall by id with computed seats' })
  @ApiParam({ name: 'id', description: '24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d2' })
  @ApiOkResponse({ type: HallDetailsResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid ObjectId format' })
  @ApiNotFoundResponse({ description: 'Hall not found' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<HallDetailsResponseDto> {
    return this.hallsService.findOne(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a hall' })
  @ApiParam({ name: 'id', description: '24-character hexadecimal ObjectId', example: '65f1a2b3c4d5e6f7a8b9c0d2' })
  @ApiNoContentResponse({ description: 'Hall deleted' })
  @ApiBadRequestResponse({ description: 'Invalid ObjectId format' })
  @ApiNotFoundResponse({ description: 'Hall not found' })
  @ApiConflictResponse({ description: 'Hall is referenced by at least one showing' })
  remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.hallsService.remove(id);
  }
}
