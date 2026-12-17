import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { BookingSeat, BookingSeatSchema } from './booking-seat.schema';

@Schema({ versionKey: false })
export class Booking {
  @Prop({ type: Types.ObjectId, required: true })
  _id: Types.ObjectId;

  @Prop({ type: [BookingSeatSchema], required: true })
  seats: BookingSeat[];

  @Prop({ required: true, min: 0 })
  totalPrice: number;

  @Prop({ required: true, default: () => new Date() })
  createdAt: Date;
}

export const BookingSchema = SchemaFactory.createForClass(Booking);
