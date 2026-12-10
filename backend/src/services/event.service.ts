import { BadRequestError, ConflictError, NotFoundError } from '../errors/app-error';
import {
  EventPageData,
  EventRecord,
  IEventRepository,
  UpdateEventInput,
} from '../repositories/interfaces';
import {
  CreateEventDto,
  PaginationQueryDto,
  SearchEventsQueryDto,
  UpdateEventDto,
} from '../validators/event.validator';

export interface PaginatedEvents {
  items: EventRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function toPaginatedEvents(data: EventPageData, page: number, limit: number): PaginatedEvents {
  return {
    items: data.items,
    total: data.total,
    page,
    limit,
    totalPages: data.total === 0 ? 0 : Math.ceil(data.total / limit),
  };
}

export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async createEvent(input: CreateEventDto): Promise<EventRecord> {
    const eventCode = input.eventCode.trim();
    await this.ensureUniqueEventCode(eventCode);

    return this.eventRepo.create({
      eventCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category,
      dateTime: new Date(input.dateTime),
      ticketPriceMinor: input.ticketPriceMinor,
      seatsAvailable: input.seatsAvailable,
    });
  }

  async listUpcomingEvents(query: PaginationQueryDto): Promise<PaginatedEvents> {
    const data = await this.eventRepo.findUpcoming(
      this.nowProvider(),
      query.page,
      query.limit,
    );
    return toPaginatedEvents(data, query.page, query.limit);
  }

  async searchEvents(query: SearchEventsQueryDto): Promise<PaginatedEvents> {
    const { dateFrom, dateTo } = this.resolveSearchDateRange(query.dateFrom, query.dateTo);

    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestError('minPrice cannot exceed maxPrice');
    }

    const data = await this.eventRepo.search({
      name: query.name,
      venue: query.venue,
      category: query.category,
      dateFrom,
      dateTo,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      page: query.page,
      limit: query.limit,
    });

    return toPaginatedEvents(data, query.page, query.limit);
  }

  async updateEvent(id: string, input: UpdateEventDto): Promise<EventRecord> {
    await this.requireEventById(id);

    const updateData: UpdateEventInput = {};

    if (input.eventCode !== undefined) {
      const trimmedCode = input.eventCode.trim();
      await this.ensureUniqueEventCode(trimmedCode, id);
      updateData.eventCode = trimmedCode;
    }

    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.venue !== undefined) updateData.venue = input.venue.trim();
    if (input.category !== undefined) updateData.category = input.category;
    if (input.dateTime !== undefined) updateData.dateTime = new Date(input.dateTime);
    if (input.ticketPriceMinor !== undefined) updateData.ticketPriceMinor = input.ticketPriceMinor;
    if (input.seatsAvailable !== undefined) updateData.seatsAvailable = input.seatsAvailable;

    return this.eventRepo.update(id, updateData);
  }

  async deleteEvent(id: string): Promise<void> {
    await this.requireEventById(id);
    await this.eventRepo.delete(id);
  }

  private async requireEventById(id: string): Promise<EventRecord> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    return existing;
  }

  private async ensureUniqueEventCode(eventCode: string, excludeId?: string): Promise<void> {
    const collision = await this.eventRepo.findByEventCode(eventCode);
    if (collision && collision.id !== excludeId) {
      throw new ConflictError(`An event with eventCode '${eventCode}' already exists`);
    }
  }

  /**
   * Defaults search to upcoming events when neither date bound is provided;
   * otherwise honours the caller-supplied date range verbatim.
   */
  private resolveSearchDateRange(
    dateFromRaw?: string,
    dateToRaw?: string,
  ): { dateFrom?: Date; dateTo?: Date } {
    const dateFrom = dateFromRaw
      ? new Date(dateFromRaw)
      : dateToRaw
        ? undefined
        : this.nowProvider();
    const dateTo = dateToRaw ? new Date(dateToRaw) : undefined;

    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new BadRequestError('dateFrom cannot be after dateTo');
    }

    return { dateFrom, dateTo };
  }
}
