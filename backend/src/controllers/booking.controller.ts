import { Request } from 'express';
import { UnauthorizedError } from '../errors/app-error';
import { BookingService } from '../services/booking.service';
import { asyncHandler } from '../utils/async-handler';
import { AddSeatsDto, BookTicketsDto } from '../validators/booking.validator';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  return req.user.userId;
}

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = asyncHandler(async (req, res) => {
    const userId = getAuthenticatedUserId(req);
    const { tickets } = req.body as BookTicketsDto;
    const booking = await this.bookingService.bookTickets(
      userId,
      req.params.id as string,
      tickets,
    );
    res.status(201).json(booking);
  });

  getMyBookings = asyncHandler(async (req, res) => {
    const userId = getAuthenticatedUserId(req);
    const bookings = await this.bookingService.getMyBookings(userId);
    res.status(200).json(bookings);
  });

  cancel = asyncHandler(async (req, res) => {
    const userId = getAuthenticatedUserId(req);
    const cancelled = await this.bookingService.cancelBooking(
      userId,
      req.params.id as string,
    );
    res.status(200).json(cancelled);
  });

  addSeats = asyncHandler(async (req, res) => {
    const { seats } = req.body as AddSeatsDto;
    const updated = await this.bookingService.addSeats(req.params.id as string, seats);
    res.status(200).json(updated);
  });
}
