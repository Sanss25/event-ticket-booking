import { Prisma, PrismaClient } from '@prisma/client';
import {
  CreateEventInput,
  EventPageData,
  EventRecord,
  EventSearchFilters,
  IEventRepository,
  UpdateEventInput,
} from './interfaces';

function buildSearchWhere(filters: EventSearchFilters): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = {};

  if (filters.name) {
    where.name = { contains: filters.name };
  }
  if (filters.venue) {
    where.venue = { contains: filters.venue };
  }
  if (filters.category) {
    where.category = filters.category;
  }
  if (filters.dateFrom || filters.dateTo) {
    where.dateTime = {
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    };
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPriceMinor = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  return where;
}

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateEventInput): Promise<EventRecord> {
    return this.prisma.event.create({ data });
  }

  async findById(id: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { eventCode } });
  }

  async findUpcoming(now: Date, page: number, limit: number): Promise<EventPageData> {
    return this.findPaginated({ dateTime: { gt: now } }, page, limit);
  }

  async search(filters: EventSearchFilters): Promise<EventPageData> {
    return this.findPaginated(buildSearchWhere(filters), filters.page, filters.limit);
  }

  async update(id: string, data: UpdateEventInput): Promise<EventRecord> {
    return this.prisma.event.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    return this.prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } },
    });
  }

  private async findPaginated(
    where: Prisma.EventWhereInput,
    page: number,
    limit: number,
  ): Promise<EventPageData> {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: { dateTime: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { items, total };
  }
}
