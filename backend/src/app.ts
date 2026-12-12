import { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { Application } from 'express';
import { loadEnv } from './config/env';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { createAuthMiddleware } from './middleware/auth.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { PrismaBookingRepository } from './repositories/booking.repository';
import { PrismaEventRepository } from './repositories/event.repository';
import { PrismaUserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';

/**
 * Builds and configures the Express application instance with wired dependencies.
 */
export function createApp(prismaClient?: PrismaClient): Application {
  const env = loadEnv();
  const prisma =
    prismaClient ??
    new PrismaClient({
      datasources: { db: { url: env.databaseUrl } },
    });

  const authMiddleware = createAuthMiddleware(env.jwtSecret);

  const userRepo = new PrismaUserRepository(prisma);
  const authService = new AuthService(userRepo, env.jwtSecret, env.jwtExpiresIn);
  const authController = new AuthController(authService);

  const eventRepo = new PrismaEventRepository(prisma);
  const eventService = new EventService(eventRepo);
  const eventController = new EventController(eventService);

  const bookingRepo = new PrismaBookingRepository(prisma);
  const bookingService = new BookingService(bookingRepo, eventRepo);
  const bookingController = new BookingController(bookingService);

  const app = express();

  const allowedOrigins = env.corsOrigin.split(',').map((origin) => origin.trim()).filter(Boolean);
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController, authMiddleware));
  app.use('/api/bookings', createBookingRouter(bookingController, authMiddleware));

  app.use(errorMiddleware);
  return app;
}
