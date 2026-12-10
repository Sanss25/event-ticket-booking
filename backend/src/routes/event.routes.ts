import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import { addSeatsSchema, bookTicketsSchema } from '../validators/booking.validator';
import {
  createEventSchema,
  paginationQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export function createEventRouter(
  controller: EventController,
  bookingController: BookingController,
  authMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', validateQuery(paginationQuerySchema), controller.listUpcoming);
  router.get('/search', validateQuery(searchEventsQuerySchema), controller.search);
  router.post('/', requireRole('ADMIN'), validateBody(createEventSchema), controller.create);
  router.put('/:id', requireRole('ADMIN'), validateBody(updateEventSchema), controller.update);
  router.delete('/:id', requireRole('ADMIN'), controller.remove);

  router.post('/:id/book', validateBody(bookTicketsSchema), bookingController.book);
  router.post(
    '/:id/add-seats',
    requireRole('ADMIN'),
    validateBody(addSeatsSchema),
    bookingController.addSeats,
  );

  return router;
}
