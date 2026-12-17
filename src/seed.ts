import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AppModule } from './app.module';
import { Film, FilmDocument } from './films/schemas/film.schema';
import { generateHallSeats } from './halls/hall-seats.helper';
import { Hall, HallDocument } from './halls/schemas/hall.schema';
import { Showing, ShowingDocument } from './showings/schemas/showing.schema';

async function seed(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const filmModel = app.get<Model<FilmDocument>>(getModelToken(Film.name));
    const hallModel = app.get<Model<HallDocument>>(getModelToken(Hall.name));
    const showingModel = app.get<Model<ShowingDocument>>(getModelToken(Showing.name));

    const filmInputs = [
      { title: 'Inception', durationMinutes: 148, releaseYear: 2010 },
      { title: 'Interstellar', durationMinutes: 169, releaseYear: 2014 },
    ];

    const films: FilmDocument[] = [];
    for (const input of filmInputs) {
      let film = await filmModel
        .findOne({ title: input.title, releaseYear: input.releaseYear })
        .exec();
      if (!film) {
        film = await filmModel.create(input);
      }
      films.push(film);
    }

    const hallInputs = [
      { name: 'Red Hall', rows: 5, seatsPerRow: 8 },
      { name: 'Blue Hall', rows: 3, seatsPerRow: 5 },
    ];

    const halls: HallDocument[] = [];
    for (const input of hallInputs) {
      let hall = await hallModel.findOne({ name: input.name }).exec();
      if (!hall) {
        hall = await hallModel.create(input);
      }
      halls.push(hall);
    }

    const targetYear = new Date().getUTCFullYear() + 1;
    const showingInputs = [
      {
        film: films[0]._id,
        hall: halls[0]._id,
        startsAt: new Date(Date.UTC(targetYear, 5, 1, 18, 0, 0, 0)),
        price: 15000,
        hallDoc: halls[0],
      },
      {
        film: films[0]._id,
        hall: halls[1]._id,
        startsAt: new Date(Date.UTC(targetYear, 5, 2, 19, 30, 0, 0)),
        price: 12500,
        hallDoc: halls[1],
      },
      {
        film: films[1]._id,
        hall: halls[0]._id,
        startsAt: new Date(Date.UTC(targetYear, 5, 3, 17, 0, 0, 0)),
        price: 16000,
        hallDoc: halls[0],
      },
      {
        film: films[1]._id,
        hall: halls[1]._id,
        startsAt: new Date(Date.UTC(targetYear, 5, 4, 20, 0, 0, 0)),
        price: 13500,
        hallDoc: halls[1],
      },
    ];

    const showings: ShowingDocument[] = [];
    for (const input of showingInputs) {
      let showing = await showingModel
        .findOne({
          film: input.film,
          hall: input.hall,
          startsAt: input.startsAt,
        })
        .exec();

      if (!showing) {
        const seats = generateHallSeats(input.hallDoc.rows, input.hallDoc.seatsPerRow).map(
          (coordinate) => ({
            row: coordinate.row,
            seat: coordinate.seat,
            bookingId: null,
          }),
        );
        showing = await showingModel.create({
          film: input.film,
          hall: input.hall,
          startsAt: input.startsAt,
          price: input.price,
          seats,
          bookings: [],
        });
      }
      showings.push(showing);
    }

    const firstShowing = showings[0];
    if (firstShowing.bookings.length === 0) {
      const seatsToBook = [
        { row: 1, seat: 1 },
        { row: 1, seat: 2 },
      ];
      const bookingId = new Types.ObjectId();
      const totalPrice = firstShowing.price * seatsToBook.length;

      await showingModel
        .updateOne(
          {
            _id: firstShowing._id,
            $and: seatsToBook.map((item) => ({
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
                seats: seatsToBook,
                totalPrice,
                createdAt: new Date(),
              },
            },
          },
          {
            arrayFilters: [
              {
                $or: seatsToBook.map((item) => ({
                  'target.row': item.row,
                  'target.seat': item.seat,
                })),
              },
            ],
          },
        )
        .exec();
    }

    console.log(
      `Seed completed: ${films.length} films, ${halls.length} halls, ${showings.length} showings.`,
    );
  } finally {
    await app.close();
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
