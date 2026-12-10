import bcrypt from 'bcrypt';
import { ConflictError, ForbiddenError, NotFoundError } from '../../src/errors/app-error';
import { PrismaBookingRepository } from '../../src/repositories/booking.repository';
import { PrismaEventRepository } from '../../src/repositories/event.repository';
import { closeTestDb, getTestPrisma, initTestEnv, resetTestDb } from '../helpers/test-db';

describe('PrismaBookingRepository (unit/persistence & transactions)', () => {
  initTestEnv();
  const prisma = getTestPrisma();
  const bookingRepo = new PrismaBookingRepository(prisma);
  const eventRepo = new PrismaEventRepository(prisma);
  const referenceNow = new Date('2026-12-11T00:00:00.000Z');

  async function seedUser(email: string) {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    return prisma.user.create({
      data: { name: 'Tester', email, passwordHash, role: 'USER' },
    });
  }

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await resetTestDb();
    await closeTestDb();
  });

  it('atomically creates booking with minor-unit totalPrice snapshot and decrements seats', async () => {
    const user = await seedUser('buyer@example.com');
    const event = await eventRepo.create({
      eventCode: 'TX-1',
      name: 'Indie Concert',
      venue: 'Main Stage',
      category: 'concert',
      dateTime: new Date('2030-05-01T18:00:00.000Z'),
      ticketPriceMinor: 3250,
      seatsAvailable: 10,
    });

    const booking = await bookingRepo.createBookingAtomic({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      now: referenceNow,
    });

    expect(booking.status).toBe('CONFIRMED');
    expect(booking.tickets).toBe(3);
    expect(booking.totalPriceMinor).toBe(9750);
    expect(booking.event.seatsAvailable).toBe(7);

    const refreshedEvent = await eventRepo.findById(event.id);
    expect(refreshedEvent?.seatsAvailable).toBe(7);
  });

  it('throws ConflictError without changing seats when booking past event or exceeding seats', async () => {
    const user = await seedUser('buyer2@example.com');
    const pastEvent = await eventRepo.create({
      eventCode: 'PAST-TX',
      name: 'Old Concert',
      venue: 'Hall',
      category: 'concert',
      dateTime: new Date('2024-01-01T18:00:00.000Z'),
      ticketPriceMinor: 2000,
      seatsAvailable: 20,
    });
    const smallEvent = await eventRepo.create({
      eventCode: 'SMALL-TX',
      name: 'Intimate Show',
      venue: 'Club',
      category: 'theatre',
      dateTime: new Date('2030-05-01T18:00:00.000Z'),
      ticketPriceMinor: 2000,
      seatsAvailable: 2,
    });

    await expect(
      bookingRepo.createBookingAtomic({
        userId: user.id,
        eventId: pastEvent.id,
        tickets: 1,
        now: referenceNow,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await eventRepo.findById(pastEvent.id))?.seatsAvailable).toBe(20);

    await expect(
      bookingRepo.createBookingAtomic({
        userId: user.id,
        eventId: smallEvent.id,
        tickets: 3,
        now: referenceNow,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await eventRepo.findById(smallEvent.id))?.seatsAvailable).toBe(2);
  });

  it('atomically cancels confirmed booking, restores seats, and prevents double cancel or non-owner cancel', async () => {
    const owner = await seedUser('owner@example.com');
    const other = await seedUser('other@example.com');
    const event = await eventRepo.create({
      eventCode: 'CAN-TX',
      name: 'Opera Night',
      venue: 'Opera House',
      category: 'theatre',
      dateTime: new Date('2030-05-01T18:00:00.000Z'),
      ticketPriceMinor: 4000,
      seatsAvailable: 10,
    });

    const booking = await bookingRepo.createBookingAtomic({
      userId: owner.id,
      eventId: event.id,
      tickets: 4,
      now: referenceNow,
    });
    expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(6);

    await expect(
      bookingRepo.cancelBookingAtomic({
        userId: other.id,
        bookingId: booking.id,
        now: referenceNow,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const cancelled = await bookingRepo.cancelBookingAtomic({
      userId: owner.id,
      bookingId: booking.id,
      now: referenceNow,
    });
    expect(cancelled.status).toBe('CANCELLED');
    expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);

    await expect(
      bookingRepo.cancelBookingAtomic({
        userId: owner.id,
        bookingId: booking.id,
        now: referenceNow,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);
  });

  it('throws NotFoundError when booking or cancelling nonexistent records and increments seats with addSeats', async () => {
    const user = await seedUser('user3@example.com');

    await expect(
      bookingRepo.createBookingAtomic({
        userId: user.id,
        eventId: 'missing-event',
        tickets: 1,
        now: referenceNow,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      bookingRepo.cancelBookingAtomic({
        userId: user.id,
        bookingId: 'missing-booking',
        now: referenceNow,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    const event = await eventRepo.create({
      eventCode: 'ADD-TX',
      name: 'Sports Game',
      venue: 'Arena',
      category: 'sports',
      dateTime: new Date('2030-05-01T18:00:00.000Z'),
      ticketPriceMinor: 1500,
      seatsAvailable: 12,
    });

    const updated = await eventRepo.addSeats(event.id, 8);
    expect(updated.seatsAvailable).toBe(20);
  });
});
