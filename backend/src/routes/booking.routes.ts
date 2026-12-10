import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';

export function createBookingRouter(
  controller: BookingController,
  authMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/me', controller.getMyBookings);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
