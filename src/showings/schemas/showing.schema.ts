import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Film } from '../../films/schemas/film.schema';
import { Hall } from '../../halls/schemas/hall.schema';
import { Booking, BookingSchema } from './booking.schema';
import { ShowingSeat, ShowingSeatSchema } from './showing-seat.schema';

@Schema({ collection: 'showings', versionKey: false })
export class Showing {
  @Prop({ type: Types.ObjectId, ref: Film.name, required: true })
  film: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: Hall.name, required: true })
  hall: Types.ObjectId;

  @Prop({ required: true })
  startsAt: Date;

  @Prop({ required: true, min: 1 })
  price: number;

  @Prop({ type: [ShowingSeatSchema], required: true, default: [] })
  seats: ShowingSeat[];

  @Prop({ type: [BookingSchema], required: true, default: [] })
  bookings: Booking[];
}

export type ShowingDocument = HydratedDocument<Showing>;
export const ShowingSchema = SchemaFactory.createForClass(Showing);
ShowingSchema.index({ startsAt: 1, _id: 1 });
ShowingSchema.index({ film: 1, startsAt: 1, _id: 1 });
ShowingSchema.index({ 'bookings._id': 1 });
