import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { closeTestDb, getTestPrisma, initTestEnv, resetTestDb } from '../helpers/test-db';

describe('Events API (integration)', () => {
  initTestEnv();
  const prisma = getTestPrisma();
  const app = createApp(prisma);

  async function createUserAndToken(role: 'USER' | 'ADMIN', email: string): Promise<string> {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `${role} Tester`,
        email,
        passwordHash,
        role,
      },
    });
    return jwt.sign({ role: user.role }, process.env.JWT_SECRET!, {
      subject: user.id,
      expiresIn: '1h',
    });
  }

  const upcomingEventPayload = {
    eventCode: 'ROCK-2030',
    name: 'Midnight Rock Live',
    venue: 'Wembley Stadium',
    category: 'concert',
    dateTime: '2030-08-20T19:30:00.000Z',
    ticketPriceMinor: 7500,
    seatsAvailable: 500,
  };

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await resetTestDb();
    await closeTestDb();
  });

  describe('Auth & Role enforcement', () => {
    it('returns 401 for unauthenticated requests to all event endpoints', async () => {
      const checks = await Promise.all([
        request(app).get('/api/events'),
        request(app).get('/api/events/search'),
        request(app).post('/api/events').send(upcomingEventPayload),
        request(app).put('/api/events/some-id').send({ name: 'New' }),
        request(app).delete('/api/events/some-id'),
      ]);

      for (const res of checks) {
        expect(res.status).toBe(401);
      }
    });

    it('returns 401 when JWT is expired', async () => {
      const expiredToken = jwt.sign(
        { sub: 'user-1', role: 'USER', exp: Math.floor(Date.now() / 1000) - 120 },
        process.env.JWT_SECRET!,
      );

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
    });

    it('returns 403 when a USER attempts admin event mutations', async () => {
      const userToken = await createUserAndToken('USER', 'user@example.com');

      const postRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(upcomingEventPayload);
      const putRes = await request(app)
        .put('/api/events/evt-1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      const delRes = await request(app)
        .delete('/api/events/evt-1')
        .set('Authorization', `Bearer ${userToken}`);

      expect(postRes.status).toBe(403);
      expect(putRes.status).toBe(403);
      expect(delRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and returns 201', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(upcomingEventPayload);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        eventCode: 'ROCK-2030',
        name: 'Midnight Rock Live',
        venue: 'Wembley Stadium',
        category: 'concert',
        ticketPriceMinor: 7500,
        seatsAvailable: 500,
      });
      expect(res.body.id).toEqual(expect.any(String));
    });

    it('accepts zero ticketPriceMinor and zero seatsAvailable boundaries', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...upcomingEventPayload,
          eventCode: 'FREE-001',
          ticketPriceMinor: 0,
          seatsAvailable: 0,
        });

      expect(res.status).toBe(201);
      expect(res.body.ticketPriceMinor).toBe(0);
      expect(res.body.seatsAvailable).toBe(0);
    });

    it('returns 409 when creating an event with duplicate eventCode', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(upcomingEventPayload);

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...upcomingEventPayload, name: 'Another Event' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/eventCode|exists|duplicate/i);
    });

    it('returns 400 for invalid category, non-integer/negative price, negative seats, or invalid date', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');

      const badPayloads = [
        { ...upcomingEventPayload, eventCode: 'B1', category: 'festival' },
        { ...upcomingEventPayload, eventCode: 'B2', ticketPriceMinor: 49.99 },
        { ...upcomingEventPayload, eventCode: 'B3', ticketPriceMinor: -100 },
        { ...upcomingEventPayload, eventCode: 'B4', seatsAvailable: -1 },
        { ...upcomingEventPayload, eventCode: 'B5', seatsAvailable: 10.5 },
        { ...upcomingEventPayload, eventCode: 'B6', dateTime: 'not-a-date' },
      ];

      for (const payload of badPayloads) {
        const res = await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload);
        expect(res.status).toBe(400);
        expect(res.body.error).toEqual(expect.any(String));
      }
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events ordered by dateTime ascending with pagination', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');
      const userToken = await createUserAndToken('USER', 'user@example.com');

      const seedEvents = [
        { ...upcomingEventPayload, eventCode: 'PAST-01', dateTime: '2020-01-01T10:00:00.000Z' },
        { ...upcomingEventPayload, eventCode: 'UP-03', dateTime: '2032-03-01T10:00:00.000Z' },
        { ...upcomingEventPayload, eventCode: 'UP-01', dateTime: '2030-01-01T10:00:00.000Z' },
        { ...upcomingEventPayload, eventCode: 'UP-02', dateTime: '2031-01-01T10:00:00.000Z' },
      ];

      for (const ev of seedEvents) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(ev);
      }

      const page1 = await request(app)
        .get('/api/events?page=1&limit=2')
        .set('Authorization', `Bearer ${userToken}`);

      expect(page1.status).toBe(200);
      expect(page1.body.total).toBe(3);
      expect(page1.body.page).toBe(1);
      expect(page1.body.limit).toBe(2);
      expect(page1.body.totalPages).toBe(2);
      expect(page1.body.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-01',
        'UP-02',
      ]);

      const page2 = await request(app)
        .get('/api/events?page=2&limit=2')
        .set('Authorization', `Bearer ${userToken}`);

      expect(page2.status).toBe(200);
      expect(page2.body.items.map((e: { eventCode: string }) => e.eventCode)).toEqual(['UP-03']);
    });

    it('returns 400 for invalid pagination parameters', async () => {
      const userToken = await createUserAndToken('USER', 'user@example.com');

      const res = await request(app)
        .get('/api/events?page=0&limit=-5')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events/search', () => {
    it('filters by individual criteria, combined criteria, default upcoming-only, explicit date range, and pagination', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');
      const userToken = await createUserAndToken('USER', 'user@example.com');

      const fixtures = [
        {
          eventCode: 'SRCH-PAST',
          name: 'Classic Rock Rewind',
          venue: 'Apollo Hall',
          category: 'concert',
          dateTime: '2021-05-01T18:00:00.000Z',
          ticketPriceMinor: 3000,
          seatsAvailable: 100,
        },
        {
          eventCode: 'SRCH-1',
          name: 'Indie Rock Night',
          venue: 'Apollo Hall',
          category: 'concert',
          dateTime: '2030-05-01T18:00:00.000Z',
          ticketPriceMinor: 2500,
          seatsAvailable: 100,
        },
        {
          eventCode: 'SRCH-2',
          name: 'Global AI Conference',
          venue: 'Expo Dome',
          category: 'conference',
          dateTime: '2030-06-15T09:00:00.000Z',
          ticketPriceMinor: 12000,
          seatsAvailable: 400,
        },
        {
          eventCode: 'SRCH-3',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: '2030-07-20T15:00:00.000Z',
          ticketPriceMinor: 5000,
          seatsAvailable: 800,
        },
        {
          eventCode: 'SRCH-4',
          name: 'Hamlet',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: '2030-09-10T19:00:00.000Z',
          ticketPriceMinor: 6000,
          seatsAvailable: 150,
        },
      ];

      for (const ev of fixtures) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(ev);
      }

      // Default upcoming-only excludes SRCH-PAST even though name matches "Rock"
      const byName = await request(app)
        .get('/api/events/search?name=Rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.items.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SRCH-1']);

      // Explicit date range in the past honours supplied range
      const pastRange = await request(app)
        .get(
          '/api/events/search?dateFrom=2021-01-01T00:00:00.000Z&dateTo=2021-12-31T23:59:59.000Z',
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(pastRange.status).toBe(200);
      expect(pastRange.body.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRCH-PAST',
      ]);

      // Filter by venue
      const byVenue = await request(app)
        .get('/api/events/search?venue=Expo')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.body.items.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SRCH-2']);

      // Filter by category
      const byCategory = await request(app)
        .get('/api/events/search?category=theatre')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.body.items.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRCH-4',
      ]);

      // Combined price + pagination
      const pricePaginated = await request(app)
        .get('/api/events/search?minPrice=2500&maxPrice=6000&page=2&limit=2')
        .set('Authorization', `Bearer ${userToken}`);
      expect(pricePaginated.status).toBe(200);
      expect(pricePaginated.body.total).toBe(3);
      expect(pricePaginated.body.totalPages).toBe(2);
      expect(pricePaginated.body.items).toHaveLength(1);
    });

    it('returns 400 when search query filters are invalid', async () => {
      const userToken = await createUserAndToken('USER', 'user@example.com');

      const badQueries = [
        '/api/events/search?category=invalid',
        '/api/events/search?minPrice=5000&maxPrice=1000',
        '/api/events/search?dateFrom=2030-10-01T00:00:00.000Z&dateTo=2030-01-01T00:00:00.000Z',
        '/api/events/search?minPrice=-10',
      ];

      for (const query of badQueries) {
        const res = await request(app).get(query).set('Authorization', `Bearer ${userToken}`);
        expect(res.status).toBe(400);
      }
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('updates an event and rejects duplicate eventCode from another event with 409', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');

      const ev1 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...upcomingEventPayload, eventCode: 'EVT-A' });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...upcomingEventPayload, eventCode: 'EVT-B' });

      // Keeping own eventCode and updating fields succeeds
      const updateOk = await request(app)
        .put(`/api/events/${ev1.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Updated Rock Live',
          ticketPriceMinor: 8000,
        });
      expect(updateOk.status).toBe(200);
      expect(updateOk.body.name).toBe('Updated Rock Live');
      expect(updateOk.body.ticketPriceMinor).toBe(8000);

      // Colliding with EVT-B returns 409
      const updateConflict = await request(app)
        .put(`/api/events/${ev1.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-B' });
      expect(updateConflict.status).toBe(409);

      // Unknown event returns 404
      const updateMissing = await request(app)
        .put('/api/events/nonexistent-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost' });
      expect(updateMissing.status).toBe(404);
    });

    it('deletes an event and returns 404 when deleting again or nonexistent', async () => {
      const adminToken = await createUserAndToken('ADMIN', 'admin@example.com');

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(upcomingEventPayload);

      const delOk = await request(app)
        .delete(`/api/events/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delOk.status).toBe(200);

      const delAgain = await request(app)
        .delete(`/api/events/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delAgain.status).toBe(404);
    });
  });
});
