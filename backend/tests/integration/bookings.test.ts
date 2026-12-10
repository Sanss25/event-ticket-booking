import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { closeTestDb, getTestPrisma, initTestEnv, resetTestDb } from '../helpers/test-db';

describe('Bookings & Seats API (integration)', () => {
  initTestEnv();
  const prisma = getTestPrisma();
  const app = createApp(prisma);

  async function createUserAndToken(role: 'USER' | 'ADMIN', email: string) {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: { name: `${role} User`, email, passwordHash, role },
    });
    const token = jwt.sign({ role: user.role }, process.env.JWT_SECRET!, {
      subject: user.id,
      expiresIn: '1h',
    });
    return { user, token };
  }

  async function seedEvent(overrides: Partial<{
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: Date;
    ticketPriceMinor: number;
    seatsAvailable: number;
  }> = {}) {
    return prisma.event.create({
      data: {
        eventCode: 'EVT-2030-1',
        name: 'Summer Jazz Festival',
        venue: 'City Pavilion',
        category: 'concert',
        dateTime: new Date('2030-08-15T19:00:00.000Z'),
        ticketPriceMinor: 4999,
        seatsAvailable: 50,
        ...overrides,
      },
    });
  }

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await resetTestDb();
    await closeTestDb();
  });

  describe('Auth enforcement', () => {
    it('returns 401 for unauthenticated requests to booking and seat endpoints', async () => {
      const checks = await Promise.all([
        request(app).post('/api/events/evt-1/book').send({ tickets: 1 }),
        request(app).post('/api/events/evt-1/add-seats').send({ seats: 5 }),
        request(app).get('/api/bookings/me'),
        request(app).post('/api/bookings/bkg-1/cancel'),
      ]);

      for (const res of checks) {
        expect(res.status).toBe(401);
      }
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, stores totalPriceMinor snapshot, sets CONFIRMED, and decrements seats', async () => {
      const { user, token } = await createUserAndToken('USER', 'buyer@example.com');
      const { token: adminToken } = await createUserAndToken('ADMIN', 'admin@example.com');
      const event = await seedEvent({ ticketPriceMinor: 2550, seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        totalPriceMinor: 7650,
        status: 'CONFIRMED',
      });
      expect(res.body.bookedAt).toEqual(expect.any(String));

      const refreshedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(refreshedEvent?.seatsAvailable).toBe(7);

      // Updating event ticketPriceMinor afterwards must not alter existing booking snapshot
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPriceMinor: 9999 });

      const storedBooking = await prisma.booking.findUnique({ where: { id: res.body.id } });
      expect(storedBooking?.totalPriceMinor).toBe(7650);
    });

    it('returns 400 when tickets is zero, negative, non-integer, or missing and leaves seats unchanged', async () => {
      const { token } = await createUserAndToken('USER', 'buyer@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      for (const body of [{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, {}]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send(body);
        expect(res.status).toBe(400);
        expect(res.body.error).toEqual(expect.any(String));
      }

      const refreshed = await prisma.event.findUnique({ where: { id: event.id } });
      expect(refreshed?.seatsAvailable).toBe(10);
    });

    it('returns 409 when requested tickets exceed seatsAvailable or event is sold out', async () => {
      const { token } = await createUserAndToken('USER', 'buyer@example.com');
      const event = await seedEvent({ seatsAvailable: 4 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/seat/i);
      expect((await prisma.event.findUnique({ where: { id: event.id } }))?.seatsAvailable).toBe(4);
    });

    it('returns 409 when booking a past event and leaves seats unchanged', async () => {
      const { token } = await createUserAndToken('USER', 'buyer@example.com');
      const pastEvent = await seedEvent({
        eventCode: 'PAST-BOOK',
        dateTime: new Date('2020-05-01T18:00:00.000Z'),
        seatsAvailable: 20,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/past/i);
      expect((await prisma.event.findUnique({ where: { id: pastEvent.id } }))?.seatsAvailable).toBe(
        20,
      );
    });

    it('returns 404 when booking a nonexistent event', async () => {
      const { token } = await createUserAndToken('USER', 'buyer@example.com');

      const res = await request(app)
        .post('/api/events/nonexistent-id/book')
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });

    it('prevents overbooking under concurrent booking requests', async () => {
      const { token: tokenA } = await createUserAndToken('USER', 'a@example.com');
      const { token: tokenB } = await createUserAndToken('USER', 'b@example.com');
      const { token: tokenC } = await createUserAndToken('USER', 'c@example.com');
      const event = await seedEvent({ eventCode: 'RACE-1', seatsAvailable: 5 });

      const responses = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ tickets: 3 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ tickets: 3 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${tokenC}`)
          .send({ tickets: 3 }),
      ]);

      const statuses = responses.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409, 409]);

      const refreshed = await prisma.event.findUnique({ where: { id: event.id } });
      expect(refreshed?.seatsAvailable).toBe(2);

      const confirmedBookings = await prisma.booking.findMany({
        where: { eventId: event.id, status: 'CONFIRMED' },
      });
      expect(confirmedBookings).toHaveLength(1);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings with event details', async () => {
      const { token: token1 } = await createUserAndToken('USER', 'u1@example.com');
      const { token: token2 } = await createUserAndToken('USER', 'u2@example.com');
      const event = await seedEvent({ seatsAvailable: 20 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token2}`)
        .send({ tickets: 1 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${token1}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].tickets).toBe(2);
      expect(res.body[0].event).toMatchObject({
        id: event.id,
        eventCode: event.eventCode,
        name: event.name,
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels owner booking before event start, restores seats, and rejects second cancel with 409', async () => {
      const { token } = await createUserAndToken('USER', 'owner@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 4 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.status).toBe('CANCELLED');
      expect((await prisma.event.findUnique({ where: { id: event.id } }))?.seatsAvailable).toBe(10);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(secondCancel.status).toBe(409);
      expect((await prisma.event.findUnique({ where: { id: event.id } }))?.seatsAvailable).toBe(10);
    });

    it('returns 403 when another user attempts to cancel someone else booking', async () => {
      const { token: ownerToken } = await createUserAndToken('USER', 'owner@example.com');
      const { token: otherToken } = await createUserAndToken('USER', 'other@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ tickets: 2 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(cancelRes.status).toBe(403);
      expect((await prisma.event.findUnique({ where: { id: event.id } }))?.seatsAvailable).toBe(8);
    });

    it('returns 409 when cancelling a booking whose event has already started', async () => {
      const { user, token } = await createUserAndToken('USER', 'late@example.com');
      const pastEvent = await seedEvent({
        eventCode: 'STARTED-1',
        dateTime: new Date('2022-01-01T12:00:00.000Z'),
        seatsAvailable: 15,
      });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: pastEvent.id,
          tickets: 3,
          totalPriceMinor: 3000,
          status: 'CONFIRMED',
        },
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(cancelRes.status).toBe(409);
      expect((await prisma.booking.findUnique({ where: { id: booking.id } }))?.status).toBe(
        'CONFIRMED',
      );
      expect((await prisma.event.findUnique({ where: { id: pastEvent.id } }))?.seatsAvailable).toBe(
        15,
      );
    });

    it('returns 404 when cancelling a nonexistent booking', async () => {
      const { token } = await createUserAndToken('USER', 'user@example.com');

      const res = await request(app)
        .post('/api/bookings/missing-booking-id/cancel')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add positive integer seats and returns updated event', async () => {
      const { token: adminToken } = await createUserAndToken('ADMIN', 'admin@example.com');
      const event = await seedEvent({ seatsAvailable: 20 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 15 });

      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(35);
      expect((await prisma.event.findUnique({ where: { id: event.id } }))?.seatsAvailable).toBe(35);
    });

    it('returns 403 when a regular USER attempts to add seats', async () => {
      const { token: userToken } = await createUserAndToken('USER', 'user@example.com');
      const event = await seedEvent({ seatsAvailable: 20 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });

      expect(res.status).toBe(403);
      expect((await prisma.event.findUnique({ where: { id: event.id } }))?.seatsAvailable).toBe(20);
    });

    it('returns 400 when seats is zero, negative, non-integer, or missing', async () => {
      const { token: adminToken } = await createUserAndToken('ADMIN', 'admin@example.com');
      const event = await seedEvent({ seatsAvailable: 20 });

      for (const body of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, {}]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(body);
        expect(res.status).toBe(400);
      }
    });

    it('returns 404 when adding seats to a nonexistent event', async () => {
      const { token: adminToken } = await createUserAndToken('ADMIN', 'admin@example.com');

      const res = await request(app)
        .post('/api/events/nonexistent-id/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });

      expect(res.status).toBe(404);
    });
  });
});
