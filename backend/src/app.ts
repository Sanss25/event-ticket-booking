import cors from 'cors';
import express, { Application } from 'express';
import { loadEnv } from './config/env';
import { errorMiddleware } from './middleware/error.middleware';

/**
 * Builds and configures the Express application instance.
 */
export function createApp(): Application {
  const env = loadEnv();
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(errorMiddleware);
  return app;
}
