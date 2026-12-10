import { BookingService } from '../services/booking.service';
import { asyncHandler } from '../utils/async-handler';
import { AddSeatsDto, BookTicketsDto } from '../validators/booking.validator';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = asyncHandler(async (req, res) => {
    const { tickets } = req.body as BookTicketsDto;
    const booking = await this.bookingService.bookTickets(
      req.user!.userId,
      req.params.id as string,
      tickets,
    );
    res.status(201).json(booking);
  });

  getMyBookings = asyncHandler(async (req, res) => {
    const bookings = await this.bookingService.getMyBookings(req.user!.userId);
    res.status(200).json(bookings);
  });

  cancel = asyncHandler(async (req, res) => {
    const cancelled = await this.bookingService.cancelBooking(
      req.user!.userId,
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
