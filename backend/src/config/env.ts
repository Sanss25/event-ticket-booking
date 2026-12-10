import dotenv from 'dotenv';

dotenv.config();

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
}

export function loadEnv(): EnvConfig {
  return {
    port: Number(process.env.PORT ?? 4000),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    databaseUrl: process.env.DATABASE_URL ?? 'file:./prisma/dev.db',
    jwtSecret: process.env.JWT_SECRET ?? 'dev-fallback-secret',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  };
}
