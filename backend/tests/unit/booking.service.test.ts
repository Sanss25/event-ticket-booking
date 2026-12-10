import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../src/errors/app-error';
import {
  BookingWithEventRecord,
  EventRecord,
  IBookingRepository,
  IEventRepository,
} from '../../src/repositories/interfaces';
import { BookingService } from '../../src/services/booking.service';

function makeMockBookingRepo(): jest.Mocked<IBookingRepository> {
  return {
    createBookingAtomic: jest.fn(),
    findByUserId: jest.fn(),
    cancelBookingAtomic: jest.fn(),
  };
}

function makeMockEventRepo(): jest.Mocked<IEventRepository> {
  return {
    create: jest.fn(),
    findById: jest.fn(),
    findByEventCode: jest.fn(),
    findUpcoming: jest.fn(),
    search: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    addSeats: jest.fn(),
  };
}

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'evt-1',
    eventCode: 'CON-2030',
    name: 'Symphony Live',
    venue: 'Royal Hall',
    category: 'concert',
    dateTime: new Date('2030-06-15T19:00:00.000Z'),
    ticketPriceMinor: 5000,
    seatsAvailable: 100,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function makeBooking(overrides: Partial<BookingWithEventRecord> = {}): BookingWithEventRecord {
  const event = makeEvent();
  return {
    id: 'bkg-1',
    userId: 'user-1',
    eventId: event.id,
    tickets: 2,
    totalPriceMinor: 10000,
    bookedAt: new Date('2026-12-11T00:00:00.000Z'),
    status: 'CONFIRMED',
    event,
    ...overrides,
  };
}

describe('BookingService (unit)', () => {
  const fixedNow = new Date('2026-12-11T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('bookTickets', () => {
    it('delegates atomic booking with current timestamp and returns created booking', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);
      const created = makeBooking();

      bookingRepo.createBookingAtomic.mockResolvedValue(created);

      const result = await service.bookTickets('user-1', 'evt-1', 2);

      expect(bookingRepo.createBookingAtomic).toHaveBeenCalledWith({
        userId: 'user-1',
        eventId: 'evt-1',
        tickets: 2,
        now: fixedNow,
      });
      expect(result).toEqual(created);
    });

    it('rejects non-positive or non-integer ticket counts with BadRequestError', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);

      for (const badTickets of [0, -2, 1.5, NaN]) {
        await expect(service.bookTickets('user-1', 'evt-1', badTickets)).rejects.toBeInstanceOf(
          BadRequestError,
        );
      }

      expect(bookingRepo.createBookingAtomic).not.toHaveBeenCalled();
    });

    it('propagates ConflictError and NotFoundError from atomic booking repository', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);

      bookingRepo.createBookingAtomic.mockRejectedValueOnce(new ConflictError('Past event'));
      await expect(service.bookTickets('user-1', 'evt-1', 1)).rejects.toBeInstanceOf(ConflictError);

      bookingRepo.createBookingAtomic.mockRejectedValueOnce(new NotFoundError('Missing'));
      await expect(service.bookTickets('user-1', 'missing', 1)).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe('getMyBookings', () => {
    it('returns bookings belonging to the given user', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);
      const list = [makeBooking()];

      bookingRepo.findByUserId.mockResolvedValue(list);

      const result = await service.getMyBookings('user-1');

      expect(bookingRepo.findByUserId).toHaveBeenCalledWith('user-1');
      expect(result).toEqual(list);
    });
  });

  describe('cancelBooking', () => {
    it('delegates atomic cancellation with userId and current timestamp', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);
      const cancelled = makeBooking({ status: 'CANCELLED' });

      bookingRepo.cancelBookingAtomic.mockResolvedValue(cancelled);

      const result = await service.cancelBooking('user-1', 'bkg-1');

      expect(bookingRepo.cancelBookingAtomic).toHaveBeenCalledWith({
        userId: 'user-1',
        bookingId: 'bkg-1',
        now: fixedNow,
      });
      expect(result.status).toBe('CANCELLED');
    });

    it('propagates ForbiddenError when non-owner tries to cancel', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);

      bookingRepo.cancelBookingAtomic.mockRejectedValue(new ForbiddenError('Not owner'));

      await expect(service.cancelBooking('other-user', 'bkg-1')).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });
  });

  describe('addSeats', () => {
    it('adds seats to an existing event', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);
      const updated = makeEvent({ seatsAvailable: 150 });

      eventRepo.findById.mockResolvedValue(makeEvent());
      eventRepo.addSeats.mockResolvedValue(updated);

      const result = await service.addSeats('evt-1', 50);

      expect(eventRepo.findById).toHaveBeenCalledWith('evt-1');
      expect(eventRepo.addSeats).toHaveBeenCalledWith('evt-1', 50);
      expect(result.seatsAvailable).toBe(150);
    });

    it('throws BadRequestError when seats is not a positive integer', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);

      for (const badSeats of [0, -10, 2.5, NaN]) {
        await expect(service.addSeats('evt-1', badSeats)).rejects.toBeInstanceOf(BadRequestError);
      }

      expect(eventRepo.addSeats).not.toHaveBeenCalled();
    });

    it('throws NotFoundError when event does not exist', async () => {
      const bookingRepo = makeMockBookingRepo();
      const eventRepo = makeMockEventRepo();
      const service = new BookingService(bookingRepo, eventRepo, () => fixedNow);

      eventRepo.findById.mockResolvedValue(null);

      await expect(service.addSeats('missing', 10)).rejects.toBeInstanceOf(NotFoundError);
      expect(eventRepo.addSeats).not.toHaveBeenCalled();
    });
  });
});
