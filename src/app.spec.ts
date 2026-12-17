import {
  BadRequestException,
  ConflictException,
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import * as request from 'supertest';
import { BookingsController } from './bookings/bookings.controller';
import { BookingsService } from './bookings/bookings.service';
import { ParseObjectIdPipe } from './common/pipes/parse-object-id.pipe';
import { envValidationSchema } from './config/env.validation';
import { FilmsController } from './films/films.controller';
import { FilmsService } from './films/films.service';
import { HallsController } from './halls/halls.controller';
import { HallsService } from './halls/halls.service';
import { ShowingsController } from './showings/showings.controller';
import { ShowingsService } from './showings/showings.service';

describe('Cinema Booking Unit and HTTP Validation Suite', () => {
  describe('envValidationSchema', () => {
    it('fails when MONGODB_URI is missing or empty', () => {
      expect(envValidationSchema.validate({}).error).toBeDefined();
      expect(envValidationSchema.validate({ MONGODB_URI: '' }).error).toBeDefined();
    });

    it('passes when MONGODB_URI is provided and applies default PORT', () => {
      const result = envValidationSchema.validate({
        MONGODB_URI: 'mongodb://localhost:27017/cinema',
      });
      expect(result.error).toBeUndefined();
      expect(result.value.PORT).toBe(3000);
    });
  });

  describe('ParseObjectIdPipe', () => {
    const pipe = new ParseObjectIdPipe();

    it('accepts valid 24-char hex ObjectId', () => {
      const id = new Types.ObjectId().toString();
      expect(pipe.transform(id)).toBe(id);
    });

    it('rejects invalid ObjectId strings including 12-char strings', () => {
      expect(() => pipe.transform('invalid')).toThrow(BadRequestException);
      expect(() => pipe.transform('123456789012')).toThrow(BadRequestException);
      expect(() => pipe.transform('zzzzzzzzzzzzzzzzzzzzzzzz')).toThrow(BadRequestException);
    });
  });

  describe('FilmsService', () => {
    it('handles CRUD and conflict on delete when showings exist', async () => {
      const filmId = new Types.ObjectId();
      const filmDoc = {
        _id: filmId,
        title: 'Inception',
        durationMinutes: 148,
        releaseYear: 2010,
      };
      const filmModel = {
        create: jest.fn().mockResolvedValue(filmDoc),
        find: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([filmDoc]) }),
        findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(filmDoc) }),
        findByIdAndUpdate: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ ...filmDoc, durationMinutes: 150 }),
        }),
        deleteOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({ deletedCount: 1 }) }),
      };
      const showingModel = {
        exists: jest.fn().mockResolvedValueOnce({ _id: new Types.ObjectId() }).mockResolvedValueOnce(null),
      };

      const service = new FilmsService(filmModel as never, showingModel as never);

      const created = await service.create({
        title: 'Inception',
        durationMinutes: 148,
        releaseYear: 2010,
      });
      expect(created).toEqual({
        id: filmId.toString(),
        title: 'Inception',
        durationMinutes: 148,
        releaseYear: 2010,
      });

      const list = await service.findAll();
      expect(list).toHaveLength(1);

      const updated = await service.update(filmId.toString(), { durationMinutes: 150 });
      expect(updated.durationMinutes).toBe(150);

      await expect(service.remove(filmId.toString())).rejects.toThrow(ConflictException);
      await expect(service.remove(filmId.toString())).resolves.toBeUndefined();

      filmModel.findById.mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) });
      await expect(service.findOne(filmId.toString())).rejects.toThrow(NotFoundException);
    });
  });

  describe('HallsService', () => {
    it('computes seats for hall details, handles 409 on duplicate name and delete conflict', async () => {
      const hallId = new Types.ObjectId();
      const hallDoc = {
        _id: hallId,
        name: 'Red Hall',
        rows: 3,
        seatsPerRow: 5,
      };
      const hallModel = {
        create: jest
          .fn()
          .mockResolvedValueOnce(hallDoc)
          .mockRejectedValueOnce({ code: 11000 }),
        find: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([hallDoc]) }),
        findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(hallDoc) }),
        deleteOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({ deletedCount: 1 }) }),
      };
      const showingModel = {
        exists: jest.fn().mockResolvedValueOnce({ _id: new Types.ObjectId() }).mockResolvedValueOnce(null),
      };

      const service = new HallsService(hallModel as never, showingModel as never);

      const created = await service.create({ name: 'Red Hall', rows: 3, seatsPerRow: 5 });
      expect(created.id).toBe(hallId.toString());

      await expect(
        service.create({ name: 'Red Hall', rows: 3, seatsPerRow: 5 }),
      ).rejects.toThrow(ConflictException);

      const details = await service.findOne(hallId.toString());
      expect(details.seats).toHaveLength(15);
      expect(details.seats[0]).toEqual({ row: 1, seat: 1 });
      expect(details.seats[14]).toEqual({ row: 3, seat: 5 });

      await expect(service.remove(hallId.toString())).rejects.toThrow(ConflictException);
      await expect(service.remove(hallId.toString())).resolves.toBeUndefined();
    });
  });

  describe('ShowingsService', () => {
    it('validates film/hall existence, future startsAt, and builds DB query filters/pagination', async () => {
      const filmId = new Types.ObjectId();
      const hallId = new Types.ObjectId();
      const showingId = new Types.ObjectId();
      const filmDoc = { _id: filmId, title: 'Dune' };
      const hallDoc = { _id: hallId, name: 'Blue Hall', rows: 2, seatsPerRow: 3 };
      const futureDate = new Date(Date.now() + 86_400_000).toISOString();

      const filmModel = {
        findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(filmDoc) }),
      };
      const hallModel = {
        findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(hallDoc) }),
      };

      const populatedShowing = {
        _id: showingId,
        film: filmDoc,
        hall: hallDoc,
        startsAt: new Date(futureDate),
        price: 12500,
      };

      const queryChain = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([populatedShowing]),
      };

      const showingModel = {
        create: jest.fn().mockResolvedValue({
          _id: showingId,
          film: filmId,
          hall: hallId,
          startsAt: new Date(futureDate),
          price: 12500,
        }),
        find: jest.fn().mockReturnValue(queryChain),
        countDocuments: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(1) }),
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({
              seats: [
                { row: 1, seat: 1, bookingId: null },
                { row: 1, seat: 2, bookingId: new Types.ObjectId() },
              ],
            }),
          }),
        }),
      };

      const service = new ShowingsService(
        showingModel as never,
        filmModel as never,
        hallModel as never,
      );

      await expect(
        service.create({
          filmId: filmId.toString(),
          hallId: hallId.toString(),
          startsAt: '2020-01-01T10:00:00.000Z',
          price: 12500,
        }),
      ).rejects.toThrow(BadRequestException);

      const created = await service.create({
        filmId: filmId.toString(),
        hallId: hallId.toString(),
        startsAt: futureDate,
        price: 12500,
      });
      expect(created.id).toBe(showingId.toString());
      expect(created.filmTitle).toBe('Dune');
      expect(created.hallName).toBe('Blue Hall');
      expect(showingModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          seats: expect.arrayContaining([
            { row: 1, seat: 1, bookingId: null },
            { row: 2, seat: 3, bookingId: null },
          ]),
          bookings: [],
        }),
      );

      await expect(
        service.findAll({ date: '2027-02-30' }),
      ).rejects.toThrow(BadRequestException);

      const page = await service.findAll({
        filmId: filmId.toString(),
        date: '2027-06-15',
        page: 2,
        limit: 5,
        sort: 'desc',
      });
      expect(page.total).toBe(1);
      expect(page.page).toBe(2);
      expect(page.limit).toBe(5);
      expect(queryChain.sort).toHaveBeenCalledWith({ startsAt: -1, _id: 1 });
      expect(queryChain.skip).toHaveBeenCalledWith(5);
      expect(queryChain.limit).toHaveBeenCalledWith(5);

      const seats = await service.findSeats(showingId.toString());
      expect(seats).toEqual([
        { row: 1, seat: 1, isBooked: false },
        { row: 1, seat: 2, isBooked: true },
      ]);
    });
  });

  describe('BookingsService', () => {
    it('enforces duplicate/bounds checks, atomic updateOne, 409 conflict, and atomic cancel', async () => {
      const showingId = new Types.ObjectId();
      const showingQuery = {
        select: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          _id: showingId,
          price: 12500,
          hall: { rows: 3, seatsPerRow: 5 },
        }),
      };

      const showingModel = {
        findById: jest.fn().mockReturnValue(showingQuery),
        updateOne: jest
          .fn()
          .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue({ matchedCount: 1 }) })
          .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue({ matchedCount: 0 }) })
          .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue({ matchedCount: 1 }) })
          .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue({ matchedCount: 0 }) }),
      };

      const service = new BookingsService(showingModel as never);

      await expect(
        service.create(showingId.toString(), {
          seats: [
            { row: 1, seat: 1 },
            { row: 1, seat: 1 },
          ],
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create(showingId.toString(), {
          seats: [{ row: 4, seat: 1 }],
        }),
      ).rejects.toThrow(BadRequestException);

      const booking = await service.create(showingId.toString(), {
        seats: [
          { row: 1, seat: 1 },
          { row: 1, seat: 2 },
        ],
      });
      expect(booking.totalPrice).toBe(25000);
      expect(showingModel.updateOne).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: showingId,
          $and: [
            { seats: { $elemMatch: { row: 1, seat: 1, bookingId: null } } },
            { seats: { $elemMatch: { row: 1, seat: 2, bookingId: null } } },
          ],
        }),
        expect.objectContaining({
          $set: { 'seats.$[target].bookingId': expect.any(Types.ObjectId) },
          $push: expect.any(Object),
        }),
        expect.objectContaining({
          arrayFilters: [
            {
              $or: [
                { 'target.row': 1, 'target.seat': 1 },
                { 'target.row': 1, 'target.seat': 2 },
              ],
            },
          ],
        }),
      );

      await expect(
        service.create(showingId.toString(), {
          seats: [{ row: 1, seat: 2 }],
        }),
      ).rejects.toThrow(ConflictException);

      const bookingId = new Types.ObjectId().toString();
      await expect(service.remove(bookingId)).resolves.toBeUndefined();
      await expect(service.remove(bookingId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('HTTP ValidationPipe, ParseObjectIdPipe, and Swagger generation', () => {
    let app: INestApplication;

    const filmsServiceMock = {
      create: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    const hallsServiceMock = {
      create: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      remove: jest.fn(),
    };
    const showingsServiceMock = {
      create: jest.fn(),
      findAll: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }),
      findOne: jest.fn(),
      findSeats: jest.fn(),
    };
    const bookingsServiceMock = {
      create: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      findByShowing: jest.fn(),
      remove: jest.fn(),
    };

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [
          FilmsController,
          HallsController,
          ShowingsController,
          BookingsController,
        ],
        providers: [
          { provide: FilmsService, useValue: filmsServiceMock },
          { provide: HallsService, useValue: hallsServiceMock },
          { provide: ShowingsService, useValue: showingsServiceMock },
          { provide: BookingsService, useValue: bookingsServiceMock },
        ],
      }).compile();

      app = moduleRef.createNestApplication();
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          transform: true,
        }),
      );
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    it('generates Swagger document with all paths', () => {
      const config = new DocumentBuilder().setTitle('Cinema').setVersion('1.0').build();
      const doc = SwaggerModule.createDocument(app, config);
      expect(doc.paths['/films']).toBeDefined();
      expect(doc.paths['/halls/{id}']).toBeDefined();
      expect(doc.paths['/showings/{id}/seats']).toBeDefined();
      expect(doc.paths['/showings/{id}/bookings']).toBeDefined();
      expect(doc.paths['/bookings/{id}']).toBeDefined();
    });

    it('validates ObjectId params and DTO payloads with 400 before hitting services', async () => {
      const server = app.getHttpServer();
      const validId = new Types.ObjectId().toString();

      await request(server).get('/films/bad-id').expect(400);
      await request(server).get('/halls/bad-id').expect(400);
      await request(server).get('/showings/bad-id').expect(400);
      await request(server).get('/showings/bad-id/seats').expect(400);
      await request(server).get('/showings/bad-id/bookings').expect(400);
      await request(server).delete('/bookings/bad-id').expect(400);

      await request(server).get('/showings?page=abc').expect(400);
      await request(server).get('/showings?limit=101').expect(400);
      await request(server).get('/showings?date=2026-12').expect(400);
      await request(server).get('/showings?sort=up').expect(400);
      await request(server).get('/showings?filmId=bad').expect(400);

      await request(server)
        .post(`/showings/${validId}/bookings`)
        .send({ seats: [null] })
        .expect(400);
      await request(server)
        .post(`/showings/${validId}/bookings`)
        .send({ seats: ['bad'] })
        .expect(400);
      await request(server)
        .post(`/showings/${validId}/bookings`)
        .send({ seats: [{ row: 0, seat: 1 }] })
        .expect(400);
    });
  });
});
