import { BadRequestError, ConflictError, NotFoundError } from '../errors/app-error';
import {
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

export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async createEvent(input: CreateEventDto): Promise<EventRecord> {
    const eventCode = input.eventCode.trim();
    const existing = await this.eventRepo.findByEventCode(eventCode);
    if (existing) {
      throw new ConflictError(`An event with eventCode '${eventCode}' already exists`);
    }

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
    const { items, total } = await this.eventRepo.findUpcoming(
      this.nowProvider(),
      query.page,
      query.limit,
    );

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    };
  }

  async searchEvents(query: SearchEventsQueryDto): Promise<PaginatedEvents> {
    const dateFrom = query.dateFrom
      ? new Date(query.dateFrom)
      : query.dateTo
        ? undefined
        : this.nowProvider();
    const dateTo = query.dateTo ? new Date(query.dateTo) : undefined;

    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new BadRequestError('dateFrom cannot be after dateTo');
    }
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestError('minPrice cannot exceed maxPrice');
    }

    const { items, total } = await this.eventRepo.search({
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

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    };
  }

  async updateEvent(id: string, input: UpdateEventDto): Promise<EventRecord> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updateData: UpdateEventInput = {};

    if (input.eventCode !== undefined) {
      const trimmedCode = input.eventCode.trim();
      const collision = await this.eventRepo.findByEventCode(trimmedCode);
      if (collision && collision.id !== id) {
        throw new ConflictError(`An event with eventCode '${trimmedCode}' already exists`);
      }
      updateData.eventCode = trimmedCode;
    }

    if (input.name !== undefined) {
      updateData.name = input.name.trim();
    }
    if (input.venue !== undefined) {
      updateData.venue = input.venue.trim();
    }
    if (input.category !== undefined) {
      updateData.category = input.category;
    }
    if (input.dateTime !== undefined) {
      updateData.dateTime = new Date(input.dateTime);
    }
    if (input.ticketPriceMinor !== undefined) {
      updateData.ticketPriceMinor = input.ticketPriceMinor;
    }
    if (input.seatsAvailable !== undefined) {
      updateData.seatsAvailable = input.seatsAvailable;
    }

    return this.eventRepo.update(id, updateData);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    await this.eventRepo.delete(id);
  }
}
