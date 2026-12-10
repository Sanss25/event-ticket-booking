import { BadRequestError, NotFoundError } from '../errors/app-error';
import {
  BookingWithEventRecord,
  EventRecord,
  IBookingRepository,
  IEventRepository,
} from '../repositories/interfaces';

function assertPositiveInteger(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new BadRequestError(`${fieldName} must be a positive integer`);
  }
}

export class BookingService {
  constructor(
    private readonly bookingRepo: IBookingRepository,
    private readonly eventRepo: IEventRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingWithEventRecord> {
    assertPositiveInteger(tickets, 'tickets');

    return this.bookingRepo.createBookingAtomic({
      userId,
      eventId,
      tickets,
      now: this.nowProvider(),
    });
  }

  async getMyBookings(userId: string): Promise<BookingWithEventRecord[]> {
    return this.bookingRepo.findByUserId(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingWithEventRecord> {
    return this.bookingRepo.cancelBookingAtomic({
      userId,
      bookingId,
      now: this.nowProvider(),
    });
  }

  async addSeats(eventId: string, seats: number): Promise<EventRecord> {
    assertPositiveInteger(seats, 'seats');

    const existing = await this.eventRepo.findById(eventId);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    return this.eventRepo.addSeats(eventId, seats);
  }
}
