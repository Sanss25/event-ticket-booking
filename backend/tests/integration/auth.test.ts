import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { closeTestDb, getTestPrisma, initTestEnv, resetTestDb } from '../helpers/test-db';

describe('Auth API (integration)', () => {
  initTestEnv();
  const app = createApp();
  const prisma = getTestPrisma();

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await resetTestDb();
    await closeTestDb();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new USER, ignores role in body, returns JWT, and never leaks passwordHash', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'Jane@Example.com',
          password: 'password123',
          role: 'ADMIN',
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER',
      });
      expect(res.body.user.id).toEqual(expect.any(String));
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
      expect(decoded.sub).toBe(res.body.user.id);
      expect(decoded.role).toBe('USER');
      expect(decoded.exp).toBeDefined();
    });

    it('returns 409 when email already exists', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'password123',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toEqual(expect.any(String));
    });

    it('returns 400 for invalid registration fields', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a registered USER and returns JWT without passwordHash', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'John Smith',
        email: 'john@example.com',
        password: 'password123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'john@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'John Smith',
        email: 'john@example.com',
        role: 'USER',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    });

    it('logs in an ADMIN user with ADMIN role in JWT', async () => {
      const passwordHash = await bcrypt.hash('AdminSecret123!', 10);
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash,
          role: 'ADMIN',
        },
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminSecret123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe('ADMIN');
      expect(res.body.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
      expect(decoded.role).toBe('ADMIN');
    });

    it('returns 401 on wrong password', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'John Smith',
        email: 'john@example.com',
        password: 'password123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'john@example.com',
        password: 'wrong-password',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toEqual(expect.any(String));
    });

    it('returns 401 on unknown email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(401);
    });

    it('returns 400 when payload is malformed', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
    });
  });
});
