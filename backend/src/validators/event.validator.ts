import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

const isoDateString = z
  .string()
  .trim()
  .refine(
    (value) => /\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value)),
    'Valid ISO dateTime is required',
  );

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'eventCode is required').max(64),
  name: z.string().trim().min(1, 'name is required').max(200),
  venue: z.string().trim().min(1, 'venue is required').max(200),
  category: z.enum(EVENT_CATEGORIES),
  dateTime: isoDateString,
  ticketPriceMinor: z.number().int().min(0, 'ticketPriceMinor must be non-negative'),
  seatsAvailable: z.number().int().min(0, 'seatsAvailable must be non-negative'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const searchEventsQuerySchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.enum(EVENT_CATEGORIES).optional(),
  dateFrom: isoDateString.optional(),
  dateTo: isoDateString.optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type CreateEventDto = z.infer<typeof createEventSchema>;
export type UpdateEventDto = z.infer<typeof updateEventSchema>;
export type PaginationQueryDto = z.infer<typeof paginationQuerySchema>;
export type SearchEventsQueryDto = z.infer<typeof searchEventsQuerySchema>;
