import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/app-error';

interface JwtClaims extends jwt.JwtPayload {
  sub: string;
  role: string;
}

/**
 * Verifies the Bearer JWT and attaches user identity and role to req.user.
 */
export function createAuthMiddleware(jwtSecret: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or invalid authorization header'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Missing bearer token'));
      return;
    }

    try {
      const payload = jwt.verify(token, jwtSecret) as JwtClaims;
      if (!payload.sub || !payload.role) {
        next(new UnauthorizedError('Invalid token payload'));
        return;
      }
      req.user = { userId: payload.sub, role: payload.role };
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired token'));
    }
  };
}
