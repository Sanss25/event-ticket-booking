import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z.number().int('tickets must be an integer').min(1, 'tickets must be at least 1'),
});

export const addSeatsSchema = z.object({
  seats: z.number().int('seats must be an integer').min(1, 'seats must be at least 1'),
});

export type BookTicketsDto = z.infer<typeof bookTicketsSchema>;
export type AddSeatsDto = z.infer<typeof addSeatsSchema>;
