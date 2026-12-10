import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../../src/errors/app-error';
import { createAuthMiddleware } from '../../src/middleware/auth.middleware';
import { requireRole } from '../../src/middleware/role.middleware';

describe('Auth & Role middleware (unit)', () => {
  const jwtSecret = 'middleware-test-secret';
  const authMiddleware = createAuthMiddleware(jwtSecret);

  function mockRes(): Response {
    return {} as Response;
  }

  it('rejects requests missing Authorization header with UnauthorizedError', () => {
    const req = { headers: {} } as Request;
    const next = jest.fn() as jest.MockedFunction<NextFunction>;

    authMiddleware(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('rejects malformed Bearer tokens with UnauthorizedError', () => {
    const req = { headers: { authorization: 'Bearer invalid.token.here' } } as Request;
    const next = jest.fn() as jest.MockedFunction<NextFunction>;

    authMiddleware(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('rejects expired JWT tokens with UnauthorizedError', () => {
    const expiredToken = jwt.sign(
      { sub: 'user-1', role: 'USER', exp: Math.floor(Date.now() / 1000) - 60 },
      jwtSecret,
    );
    const req = { headers: { authorization: `Bearer ${expiredToken}` } } as Request;
    const next = jest.fn() as jest.MockedFunction<NextFunction>;

    authMiddleware(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('attaches req.user and calls next() for valid JWT tokens', () => {
    const token = jwt.sign({ sub: 'user-42', role: 'ADMIN' }, jwtSecret, { expiresIn: '1h' });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = jest.fn() as jest.MockedFunction<NextFunction>;

    authMiddleware(req, mockRes(), next);

    expect(req.user).toEqual({ userId: 'user-42', role: 'ADMIN' });
    expect(next).toHaveBeenCalledWith();
  });

  describe('requireRole', () => {
    it('allows users with matching role', () => {
      const req = { user: { userId: 'admin-1', role: 'ADMIN' } } as unknown as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      requireRole('ADMIN')(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith();
    });

    it('rejects users without required role with ForbiddenError', () => {
      const req = { user: { userId: 'user-1', role: 'USER' } } as unknown as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      requireRole('ADMIN')(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });

    it('rejects unauthenticated request with UnauthorizedError', () => {
      const req = {} as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      requireRole('ADMIN')(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });
  });
});
