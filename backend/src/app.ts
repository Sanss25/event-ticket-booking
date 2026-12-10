import { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { Application } from 'express';
import { loadEnv } from './config/env';
import { AuthController } from './controllers/auth.controller';
import { errorMiddleware } from './middleware/error.middleware';
import { PrismaUserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { AuthService } from './services/auth.service';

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

  const userRepo = new PrismaUserRepository(prisma);
  const authService = new AuthService(userRepo, env.jwtSecret, env.jwtExpiresIn);
  const authController = new AuthController(authService);

  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));

  app.use(errorMiddleware);
  return app;
}
