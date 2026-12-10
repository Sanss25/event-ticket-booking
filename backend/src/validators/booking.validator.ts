import { z } from 'zod';

function positiveIntegerField(fieldName: string) {
  return z
    .number()
    .int(`${fieldName} must be an integer`)
    .min(1, `${fieldName} must be at least 1`);
}

export const bookTicketsSchema = z.object({
  tickets: positiveIntegerField('tickets'),
});

export const addSeatsSchema = z.object({
  seats: positiveIntegerField('seats'),
});

export type BookTicketsDto = z.infer<typeof bookTicketsSchema>;
export type AddSeatsDto = z.infer<typeof addSeatsSchema>;
