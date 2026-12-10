import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ConflictError, UnauthorizedError } from '../../src/errors/app-error';
import { IUserRepository, UserRecord } from '../../src/repositories/interfaces';
import { AuthService } from '../../src/services/auth.service';

function makeMockUserRepo(): jest.Mocked<IUserRepository> {
  return {
    findByEmail: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
  };
}

describe('AuthService (unit)', () => {
  const jwtSecret = 'unit-test-secret';
  const jwtExpiresIn = '1h';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('hashes the password, forces role USER, normalizes email, and excludes passwordHash', async () => {
      const userRepo = makeMockUserRepo();
      const service = new AuthService(userRepo, jwtSecret, jwtExpiresIn);

      userRepo.findByEmail.mockResolvedValue(null);
      userRepo.create.mockImplementation(async (data) => ({
        id: 'user-1',
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      }));

      const result = await service.register({
        name: 'Alice',
        email: 'Alice@Example.com',
        password: 'password123',
        // Attempting privilege escalation must never assign ADMIN
        role: 'ADMIN',
      } as unknown as { name: string; email: string; password: string });

      expect(userRepo.findByEmail).toHaveBeenCalledWith('alice@example.com');
      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Alice',
          email: 'alice@example.com',
          role: 'USER',
        }),
      );

      const savedHash = userRepo.create.mock.calls[0][0].passwordHash;
      expect(savedHash).not.toBe('password123');
      expect(await bcrypt.compare('password123', savedHash)).toBe(true);

      expect(result.user).toEqual({
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'USER',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

      const decoded = jwt.verify(result.token, jwtSecret) as jwt.JwtPayload;
      expect(decoded.sub).toBe('user-1');
      expect(decoded.role).toBe('USER');
      expect(decoded.exp).toBeDefined();
    });

    it('throws ConflictError when email is already registered', async () => {
      const userRepo = makeMockUserRepo();
      const service = new AuthService(userRepo, jwtSecret, jwtExpiresIn);

      userRepo.findByEmail.mockResolvedValue({
        id: 'existing-1',
        name: 'Existing',
        email: 'alice@example.com',
        passwordHash: 'hash',
        role: 'USER',
        createdAt: new Date(),
      });

      await expect(
        service.register({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('login', () => {
    it('returns JWT with expiry and sanitized user for valid credentials', async () => {
      const userRepo = makeMockUserRepo();
      const service = new AuthService(userRepo, jwtSecret, jwtExpiresIn);
      const passwordHash = await bcrypt.hash('secret123', 10);

      const storedUser: UserRecord = {
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@example.com',
        passwordHash,
        role: 'ADMIN',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      };
      userRepo.findByEmail.mockResolvedValue(storedUser);

      const result = await service.login({
        email: 'ADMIN@example.com',
        password: 'secret123',
      });

      expect(userRepo.findByEmail).toHaveBeenCalledWith('admin@example.com');
      expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
      expect(result.user.role).toBe('ADMIN');

      const decoded = jwt.verify(result.token, jwtSecret) as jwt.JwtPayload;
      expect(decoded.sub).toBe('admin-1');
      expect(decoded.role).toBe('ADMIN');
      expect(typeof decoded.exp).toBe('number');
      expect(typeof decoded.iat).toBe('number');
      expect((decoded.exp as number) - (decoded.iat as number)).toBe(3600);
    });

    it('throws UnauthorizedError when email is unknown', async () => {
      const userRepo = makeMockUserRepo();
      const service = new AuthService(userRepo, jwtSecret, jwtExpiresIn);
      userRepo.findByEmail.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'secret123' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('throws UnauthorizedError when password is wrong', async () => {
      const userRepo = makeMockUserRepo();
      const service = new AuthService(userRepo, jwtSecret, jwtExpiresIn);
      const passwordHash = await bcrypt.hash('correct-password', 10);

      userRepo.findByEmail.mockResolvedValue({
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash,
        role: 'USER',
        createdAt: new Date(),
      });

      await expect(
        service.login({ email: 'alice@example.com', password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });
  });
});
