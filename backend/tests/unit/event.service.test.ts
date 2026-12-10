import { BadRequestError, ConflictError, NotFoundError } from '../../src/errors/app-error';
import { EventRecord, IEventRepository } from '../../src/repositories/interfaces';
import { EventService } from '../../src/services/event.service';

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

function makeEventRecord(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'evt-1',
    eventCode: 'CON-2030-01',
    name: 'Neon Horizon Tour',
    venue: 'Grand Arena',
    category: 'concert',
    dateTime: new Date('2030-06-15T19:00:00.000Z'),
    ticketPriceMinor: 4500,
    seatsAvailable: 120,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('EventService (unit)', () => {
  const fixedNow = new Date('2026-12-11T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createEvent', () => {
    it('creates an event when eventCode is unique', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      const expected = makeEventRecord();

      repo.findByEventCode.mockResolvedValue(null);
      repo.create.mockResolvedValue(expected);

      const result = await service.createEvent({
        eventCode: ' CON-2030-01 ',
        name: ' Neon Horizon Tour ',
        venue: ' Grand Arena ',
        category: 'concert',
        dateTime: '2030-06-15T19:00:00.000Z',
        ticketPriceMinor: 4500,
        seatsAvailable: 120,
      });

      expect(repo.findByEventCode).toHaveBeenCalledWith('CON-2030-01');
      expect(repo.create).toHaveBeenCalledWith({
        eventCode: 'CON-2030-01',
        name: 'Neon Horizon Tour',
        venue: 'Grand Arena',
        category: 'concert',
        dateTime: new Date('2030-06-15T19:00:00.000Z'),
        ticketPriceMinor: 4500,
        seatsAvailable: 120,
      });
      expect(result).toEqual(expected);
    });

    it('throws ConflictError when eventCode already exists', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      repo.findByEventCode.mockResolvedValue(makeEventRecord());

      await expect(
        service.createEvent({
          eventCode: 'CON-2030-01',
          name: 'Duplicate Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: '2030-06-15T19:00:00.000Z',
          ticketPriceMinor: 2000,
          seatsAvailable: 50,
        }),
      ).rejects.toBeInstanceOf(ConflictError);

      expect(repo.create).not.toHaveBeenCalled();
    });
  });

  describe('listUpcomingEvents', () => {
    it('returns paginated upcoming events and computes totalPages', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      const items = [makeEventRecord()];
      repo.findUpcoming.mockResolvedValue({ items, total: 11 });

      const result = await service.listUpcomingEvents({ page: 2, limit: 5 });

      expect(repo.findUpcoming).toHaveBeenCalledWith(fixedNow, 2, 5);
      expect(result).toEqual({
        items,
        total: 11,
        page: 2,
        limit: 5,
        totalPages: 3,
      });
    });

    it('returns totalPages 0 when no upcoming events exist', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      repo.findUpcoming.mockResolvedValue({ items: [], total: 0 });

      const result = await service.listUpcomingEvents({ page: 1, limit: 10 });

      expect(result.totalPages).toBe(0);
      expect(result.items).toEqual([]);
    });
  });

  describe('searchEvents', () => {
    it('defaults to upcoming events (dateFrom = now) when no date range is supplied', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      const items = [makeEventRecord()];
      repo.search.mockResolvedValue({ items, total: 1 });

      const result = await service.searchEvents({
        name: 'Neon',
        category: 'concert',
        page: 1,
        limit: 10,
      });

      expect(repo.search).toHaveBeenCalledWith({
        name: 'Neon',
        venue: undefined,
        category: 'concert',
        dateFrom: fixedNow,
        dateTo: undefined,
        minPrice: undefined,
        maxPrice: undefined,
        page: 1,
        limit: 10,
      });
      expect(result.totalPages).toBe(1);
    });

    it('honours supplied past dateFrom/dateTo without overriding with now', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      repo.search.mockResolvedValue({ items: [], total: 0 });

      await service.searchEvents({
        dateFrom: '2020-01-01T00:00:00.000Z',
        dateTo: '2020-12-31T23:59:59.000Z',
        page: 1,
        limit: 10,
      });

      expect(repo.search).toHaveBeenCalledWith(
        expect.objectContaining({
          dateFrom: new Date('2020-01-01T00:00:00.000Z'),
          dateTo: new Date('2020-12-31T23:59:59.000Z'),
        }),
      );
    });

    it('throws BadRequestError when minPrice exceeds maxPrice', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);

      await expect(
        service.searchEvents({ minPrice: 5000, maxPrice: 1000, page: 1, limit: 10 }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });

    it('throws BadRequestError when dateFrom is after dateTo', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);

      await expect(
        service.searchEvents({
          dateFrom: '2030-10-01T00:00:00.000Z',
          dateTo: '2030-01-01T00:00:00.000Z',
          page: 1,
          limit: 10,
        }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe('updateEvent', () => {
    it('updates event when found and eventCode does not conflict', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      const existing = makeEventRecord();
      const updated = makeEventRecord({ name: 'Updated Name' });

      repo.findById.mockResolvedValue(existing);
      repo.findByEventCode.mockResolvedValue(existing);
      repo.update.mockResolvedValue(updated);

      const result = await service.updateEvent('evt-1', {
        eventCode: 'CON-2030-01',
        name: 'Updated Name',
      });

      expect(repo.update).toHaveBeenCalledWith('evt-1', {
        eventCode: 'CON-2030-01',
        name: 'Updated Name',
      });
      expect(result).toEqual(updated);
    });

    it('throws NotFoundError when event does not exist', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      repo.findById.mockResolvedValue(null);

      await expect(service.updateEvent('missing', { name: 'X' })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('throws ConflictError when changing eventCode to one used by another event', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);

      repo.findById.mockResolvedValue(makeEventRecord({ id: 'evt-1', eventCode: 'CODE-1' }));
      repo.findByEventCode.mockResolvedValue(
        makeEventRecord({ id: 'evt-2', eventCode: 'CODE-2' }),
      );

      await expect(
        service.updateEvent('evt-1', { eventCode: 'CODE-2' }),
      ).rejects.toBeInstanceOf(ConflictError);

      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteEvent', () => {
    it('deletes an existing event', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      repo.findById.mockResolvedValue(makeEventRecord());
      repo.delete.mockResolvedValue(undefined);

      await service.deleteEvent('evt-1');

      expect(repo.delete).toHaveBeenCalledWith('evt-1');
    });

    it('throws NotFoundError when event does not exist', async () => {
      const repo = makeMockEventRepo();
      const service = new EventService(repo, () => fixedNow);
      repo.findById.mockResolvedValue(null);

      await expect(service.deleteEvent('missing')).rejects.toBeInstanceOf(NotFoundError);
      expect(repo.delete).not.toHaveBeenCalled();
    });
  });
});
