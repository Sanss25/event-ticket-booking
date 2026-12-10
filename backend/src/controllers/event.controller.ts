import { EventService } from '../services/event.service';
import { asyncHandler } from '../utils/async-handler';
import {
  CreateEventDto,
  PaginationQueryDto,
  SearchEventsQueryDto,
  UpdateEventDto,
} from '../validators/event.validator';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = asyncHandler(async (req, res) => {
    const created = await this.eventService.createEvent(req.body as CreateEventDto);
    res.status(201).json(created);
  });

  listUpcoming = asyncHandler(async (_req, res) => {
    const query = res.locals.query as PaginationQueryDto;
    const result = await this.eventService.listUpcomingEvents(query);
    res.status(200).json(result);
  });

  search = asyncHandler(async (_req, res) => {
    const query = res.locals.query as SearchEventsQueryDto;
    const result = await this.eventService.searchEvents(query);
    res.status(200).json(result);
  });

  update = asyncHandler(async (req, res) => {
    const updated = await this.eventService.updateEvent(
      req.params.id as string,
      req.body as UpdateEventDto,
    );
    res.status(200).json(updated);
  });

  remove = asyncHandler(async (req, res) => {
    await this.eventService.deleteEvent(req.params.id as string);
    res.status(200).json({ message: 'Event deleted' });
  });
}
