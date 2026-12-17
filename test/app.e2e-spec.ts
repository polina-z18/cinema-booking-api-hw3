import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Connection } from 'mongoose';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { envValidationSchema } from '../src/config/env.validation';

describe('Cinema Booking API (e2e)', () => {
  let app: INestApplication;
  let connection: Connection;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    connection = moduleFixture.get<Connection>(getConnectionToken());
    await connection.dropDatabase();
    for (const model of Object.values(connection.models)) {
      await model.syncIndexes();
    }
  });

  afterAll(async () => {
    await connection.dropDatabase();
    await app.close();
  });

  it('rejects missing MONGODB_URI in env validation', () => {
    const { error } = envValidationSchema.validate({ PORT: 3000 });
    expect(error).toBeDefined();
  });

  it('covers films, halls, showings, and atomic bookings lifecycle and errors', async () => {
    const server = app.getHttpServer();
    const invalidId = 'not-an-object-id';
    const missingId = '000000000000000000000000';

    await request(server).get('/films').expect(200).expect([]);

    await request(server)
      .post('/films')
      .send({ title: 'Missing Fields' })
      .expect(400);

    await request(server)
      .post('/films')
      .send({ title: 'Bad Types', durationMinutes: '120', releaseYear: 2024 })
      .expect(400);

    const filmRes = await request(server)
      .post('/films')
      .send({ title: 'Matrix', durationMinutes: 136, releaseYear: 1999 })
      .expect(201);
    const filmId = filmRes.body.id;
    expect(typeof filmId).toBe('string');
    expect(filmRes.body._id).toBeUndefined();

    const tempFilmRes = await request(server)
      .post('/films')
      .send({ title: 'Temp Film', durationMinutes: 90, releaseYear: 2022 })
      .expect(201);

    await request(server).get(`/films/${invalidId}`).expect(400);
    await request(server).get(`/films/${missingId}`).expect(404);
    await request(server).get(`/films/${filmId}`).expect(200);

    await request(server)
      .patch(`/films/${filmId}`)
      .send({ durationMinutes: 137 })
      .expect(200)
      .expect((res) => {
        expect(res.body.durationMinutes).toBe(137);
      });
    await request(server).patch(`/films/${invalidId}`).send({ title: 'X' }).expect(400);
    await request(server).patch(`/films/${missingId}`).send({ title: 'X' }).expect(404);
    await request(server).patch(`/films/${filmId}`).send({ releaseYear: 'bad' }).expect(400);

    await request(server)
      .post('/halls')
      .send({ name: 'Bad Hall', rows: 0, seatsPerRow: 5 })
      .expect(400);

    const hallRes = await request(server)
      .post('/halls')
      .send({ name: 'Green Hall', rows: 3, seatsPerRow: 5 })
      .expect(201);
    const hallId = hallRes.body.id;
    expect(typeof hallId).toBe('string');

    await request(server)
      .post('/halls')
      .send({ name: 'Green Hall', rows: 2, seatsPerRow: 2 })
      .expect(409);

    const tempHallRes = await request(server)
      .post('/halls')
      .send({ name: 'Temp Hall', rows: 2, seatsPerRow: 2 })
      .expect(201);

    await request(server).get('/halls').expect(200);
    await request(server).get(`/halls/${invalidId}`).expect(400);
    await request(server).get(`/halls/${missingId}`).expect(404);
    const hallDetailsRes = await request(server).get(`/halls/${hallId}`).expect(200);
    expect(hallDetailsRes.body.seats).toHaveLength(15);
    expect(hallDetailsRes.body.seats[0]).toEqual({ row: 1, seat: 1 });
    expect(hallDetailsRes.body.seats[14]).toEqual({ row: 3, seat: 5 });

    await request(server)
      .post('/showings')
      .send({
        filmId: missingId,
        hallId,
        startsAt: '2027-08-01T18:00:00.000Z',
        price: 12500,
      })
      .expect(400);

    await request(server)
      .post('/showings')
      .send({
        filmId,
        hallId: missingId,
        startsAt: '2027-08-01T18:00:00.000Z',
        price: 12500,
      })
      .expect(400);

    await request(server)
      .post('/showings')
      .send({
        filmId,
        hallId,
        startsAt: '2020-01-01T18:00:00.000Z',
        price: 12500,
      })
      .expect(400);

    await request(server)
      .post('/showings')
      .send({
        filmId,
        hallId,
        startsAt: 'not-iso',
        price: 12500,
      })
      .expect(400);

    await request(server)
      .post('/showings')
      .send({
        filmId,
        hallId,
        startsAt: '2027-08-01T18:00:00.000Z',
        price: 125.5,
      })
      .expect(400);

    const showing1Res = await request(server)
      .post('/showings')
      .send({
        filmId,
        hallId,
        startsAt: '2027-08-01T18:00:00.000Z',
        price: 12500,
      })
      .expect(201);
    const showingId = showing1Res.body.id;
    expect(showing1Res.body.seats).toBeUndefined();
    expect(showing1Res.body.bookings).toBeUndefined();
    expect(showing1Res.body.filmTitle).toBe('Matrix');
    expect(showing1Res.body.hallName).toBe('Green Hall');

    await request(server)
      .post('/showings')
      .send({
        filmId,
        hallId,
        startsAt: '2027-08-02T20:00:00.000Z',
        price: 15000,
      })
      .expect(201);

    await request(server).get('/showings?page=0').expect(400);
    await request(server).get('/showings?limit=101').expect(400);
    await request(server).get('/showings?date=2027-02-30').expect(400);
    await request(server).get('/showings?sort=invalid').expect(400);
    await request(server).get(`/showings?filmId=${invalidId}`).expect(400);

    const listRes = await request(server)
      .get(`/showings?filmId=${filmId}&date=2027-08-01&page=1&limit=10&sort=asc`)
      .expect(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].filmTitle).toBe('Matrix');
    expect(listRes.body.items[0].hallName).toBe('Green Hall');
    expect(listRes.body.items[0].seats).toBeUndefined();
    expect(listRes.body.items[0].bookings).toBeUndefined();

    await request(server).get(`/showings/${invalidId}`).expect(400);
    await request(server).get(`/showings/${missingId}`).expect(404);
    const oneShowingRes = await request(server).get(`/showings/${showingId}`).expect(200);
    expect(oneShowingRes.body.seats).toBeUndefined();
    expect(oneShowingRes.body.bookings).toBeUndefined();

    await request(server).get(`/showings/${invalidId}/seats`).expect(400);
    await request(server).get(`/showings/${missingId}/seats`).expect(404);
    const seatsBeforeRes = await request(server).get(`/showings/${showingId}/seats`).expect(200);
    expect(seatsBeforeRes.body).toHaveLength(15);
    expect(seatsBeforeRes.body.every((s: { isBooked: boolean }) => s.isBooked === false)).toBe(true);

    await request(server)
      .post(`/showings/${invalidId}/bookings`)
      .send({ seats: [{ row: 1, seat: 1 }] })
      .expect(400);
    await request(server)
      .post(`/showings/${missingId}/bookings`)
      .send({ seats: [{ row: 1, seat: 1 }] })
      .expect(404);
    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [] })
      .expect(400);
    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 1 }] })
      .expect(400);
    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 1, seat: 1 }, { row: 1, seat: 1 }] })
      .expect(400);
    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 4, seat: 1 }] })
      .expect(400);
    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 1, seat: 6 }] })
      .expect(400);
    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 0, seat: 1 }] })
      .expect(400);

    const bookingRes = await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 1, seat: 1 }, { row: 1, seat: 2 }] })
      .expect(201);
    const bookingId = bookingRes.body.id;
    expect(bookingRes.body.totalPrice).toBe(25000);

    await request(server)
      .post(`/showings/${showingId}/bookings`)
      .send({ seats: [{ row: 1, seat: 2 }, { row: 1, seat: 3 }] })
      .expect(409);

    const parallelResults = await Promise.all([
      request(server)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 2, seat: 1 }] }),
      request(server)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 2, seat: 1 }] }),
    ]);
    const statuses = parallelResults.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);

    const seatsAfterBooking = await request(server).get(`/showings/${showingId}/seats`).expect(200);
    expect(seatsAfterBooking.body[0].isBooked).toBe(true);
    expect(seatsAfterBooking.body[1].isBooked).toBe(true);
    expect(seatsAfterBooking.body[2].isBooked).toBe(false);

    await request(server).get(`/showings/${invalidId}/bookings`).expect(400);
    await request(server).get(`/showings/${missingId}/bookings`).expect(404);
    const showingBookingsRes = await request(server)
      .get(`/showings/${showingId}/bookings`)
      .expect(200);
    expect(showingBookingsRes.body).toHaveLength(2);

    const allBookingsRes = await request(server).get('/bookings').expect(200);
    expect(allBookingsRes.body).toHaveLength(2);

    await request(server).delete(`/films/${filmId}`).expect(409);
    await request(server).delete(`/halls/${hallId}`).expect(409);

    await request(server).delete(`/bookings/${invalidId}`).expect(400);
    await request(server).delete(`/bookings/${missingId}`).expect(404);
    await request(server).delete(`/bookings/${bookingId}`).expect(204);
    await request(server).delete(`/bookings/${bookingId}`).expect(404);

    const seatsAfterCancel = await request(server).get(`/showings/${showingId}/seats`).expect(200);
    expect(seatsAfterCancel.body[0].isBooked).toBe(false);
    expect(seatsAfterCancel.body[1].isBooked).toBe(false);

    await request(server).delete(`/films/${invalidId}`).expect(400);
    await request(server).delete(`/films/${missingId}`).expect(404);
    await request(server).delete(`/films/${tempFilmRes.body.id}`).expect(204);

    await request(server).delete(`/halls/${invalidId}`).expect(400);
    await request(server).delete(`/halls/${missingId}`).expect(404);
    await request(server).delete(`/halls/${tempHallRes.body.id}`).expect(204);
  });
});
