import { RequestHandler, Router } from 'express';
import { EventController } from '../controllers/event.controller';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createEventSchema,
  paginationQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export function createEventRouter(
  controller: EventController,
  authMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', validateQuery(paginationQuerySchema), controller.listUpcoming);
  router.get('/search', validateQuery(searchEventsQuerySchema), controller.search);
  router.post('/', requireRole('ADMIN'), validateBody(createEventSchema), controller.create);
  router.put('/:id', requireRole('ADMIN'), validateBody(updateEventSchema), controller.update);
  router.delete('/:id', requireRole('ADMIN'), controller.remove);

  return router;
}
