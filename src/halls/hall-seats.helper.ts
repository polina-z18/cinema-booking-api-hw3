export interface HallSeatCoordinate {
  row: number;
  seat: number;
}

export function generateHallSeats(rows: number, seatsPerRow: number): HallSeatCoordinate[] {
  const seats: HallSeatCoordinate[] = [];
  for (let row = 1; row <= rows; row += 1) {
    for (let seat = 1; seat <= seatsPerRow; seat += 1) {
      seats.push({ row, seat });
    }
  }
  return seats;
}
