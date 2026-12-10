import { PrismaEventRepository } from '../../src/repositories/event.repository';
import { closeTestDb, getTestPrisma, initTestEnv, resetTestDb } from '../helpers/test-db';

describe('PrismaEventRepository (unit/persistence)', () => {
  initTestEnv();
  const prisma = getTestPrisma();
  const repo = new PrismaEventRepository(prisma);
  const referenceNow = new Date('2026-12-11T00:00:00.000Z');

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await resetTestDb();
    await closeTestDb();
  });

  it('creates, finds by id and eventCode, updates, and deletes an event', async () => {
    const created = await repo.create({
      eventCode: 'CONF-001',
      name: 'TypeScript Summit',
      venue: 'Convention Center',
      category: 'conference',
      dateTime: new Date('2028-05-10T09:00:00.000Z'),
      ticketPriceMinor: 15000,
      seatsAvailable: 300,
    });

    expect(created.id).toEqual(expect.any(String));
    expect((await repo.findById(created.id))?.eventCode).toBe('CONF-001');
    expect((await repo.findByEventCode('CONF-001'))?.id).toBe(created.id);

    const updated = await repo.update(created.id, {
      name: 'TypeScript Summit 2028',
      seatsAvailable: 250,
    });
    expect(updated.name).toBe('TypeScript Summit 2028');
    expect(updated.seatsAvailable).toBe(250);

    await repo.delete(created.id);
    expect(await repo.findById(created.id)).toBeNull();
  });

  it('findUpcoming excludes past events, sorts ascending, and paginates', async () => {
    await repo.create({
      eventCode: 'PAST-1',
      name: 'Past Show',
      venue: 'Old Hall',
      category: 'theatre',
      dateTime: new Date('2025-01-01T10:00:00.000Z'),
      ticketPriceMinor: 1000,
      seatsAvailable: 10,
    });
    await repo.create({
      eventCode: 'FUT-2',
      name: 'Second Future',
      venue: 'Hall B',
      category: 'concert',
      dateTime: new Date('2029-02-01T10:00:00.000Z'),
      ticketPriceMinor: 2000,
      seatsAvailable: 20,
    });
    await repo.create({
      eventCode: 'FUT-1',
      name: 'First Future',
      venue: 'Hall A',
      category: 'sports',
      dateTime: new Date('2028-02-01T10:00:00.000Z'),
      ticketPriceMinor: 3000,
      seatsAvailable: 30,
    });

    const page1 = await repo.findUpcoming(referenceNow, 1, 1);
    expect(page1.total).toBe(2);
    expect(page1.items).toHaveLength(1);
    expect(page1.items[0].eventCode).toBe('FUT-1');

    const page2 = await repo.findUpcoming(referenceNow, 2, 1);
    expect(page2.items[0].eventCode).toBe('FUT-2');
  });

  it('search filters by name, venue, category, date range, and price range', async () => {
    await repo.create({
      eventCode: 'S-1',
      name: 'Jazz Night Live',
      venue: 'Blue Note Club',
      category: 'concert',
      dateTime: new Date('2028-03-10T20:00:00.000Z'),
      ticketPriceMinor: 3500,
      seatsAvailable: 80,
    });
    await repo.create({
      eventCode: 'S-2',
      name: 'Jazz & Blues Gala',
      venue: 'Symphony Hall',
      category: 'concert',
      dateTime: new Date('2028-04-10T20:00:00.000Z'),
      ticketPriceMinor: 8500,
      seatsAvailable: 200,
    });
    await repo.create({
      eventCode: 'S-3',
      name: 'Tech Expo',
      venue: 'Blue Note Club',
      category: 'conference',
      dateTime: new Date('2028-05-10T10:00:00.000Z'),
      ticketPriceMinor: 4000,
      seatsAvailable: 500,
    });

    const result = await repo.search({
      name: 'jazz',
      venue: 'blue note',
      category: 'concert',
      minPrice: 3000,
      maxPrice: 5000,
      dateFrom: new Date('2028-01-01T00:00:00.000Z'),
      dateTo: new Date('2028-12-31T23:59:59.000Z'),
      page: 1,
      limit: 10,
    });

    expect(result.total).toBe(1);
    expect(result.items[0].eventCode).toBe('S-1');
  });
});
