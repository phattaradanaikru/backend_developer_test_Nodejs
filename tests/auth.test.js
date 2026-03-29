'use strict';

const request = require('supertest');

// ── Bootstrap env before anything else ──────────────────────────────────────
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-jest';
process.env.JWT_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_NAME = process.env.DB_NAME || 'userdb';
process.env.DB_USER = process.env.DB_USER || 'appuser';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'changeme';

const db = require('../src/models');
const app = require('../src/app');

// ── Helpers ──────────────────────────────────────────────────────────────────
const uniqueEmail = () => `test_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`;

let adminToken, userToken, createdUserId;

const adminCredentials = { email: 'admin@example.com', password: 'Admin1234' };

beforeAll(async () => {
  await db.sequelize.authenticate();

  // Login as seeded admin
  const res = await request(app).post('/api/auth/login').send(adminCredentials);
  if (res.status === 200) {
    adminToken = res.body.data.accessToken;
  }
});

afterAll(async () => {
  await db.sequelize.close();
});

// ════════════════════════════════════════════════════════════════════════════
// 1. REGISTER
// ════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/register', () => {
  it('should register successfully with valid data', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: uniqueEmail(),
      password: 'Test1234',
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).not.toHaveProperty('password');
  });

  it('should reject registration with duplicate email', async () => {
    const email = uniqueEmail();
    await request(app).post('/api/auth/register').send({ name: 'Dup', email, password: 'Test1234' });
    const res = await request(app).post('/api/auth/register').send({ name: 'Dup2', email, password: 'Test1234' });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('should reject registration with invalid email format', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Bad Email',
      email: 'not-an-email',
      password: 'Test1234',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it('should reject registration with weak password (no number)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Weak Pass',
      email: uniqueEmail(),
      password: 'onlyletters',
    });
    expect(res.status).toBe(400);
  });

  it('should reject registration with password under 8 chars', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Short',
      email: uniqueEmail(),
      password: 'Ab1',
    });
    expect(res.status).toBe(400);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 2. LOGIN
// ════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/login', () => {
  it('should login successfully with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send(adminCredentials);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.user).not.toHaveProperty('password');
    adminToken = res.body.data.accessToken;
  });

  it('should reject login with wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: adminCredentials.email,
      password: 'WrongPassword1',
    });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should reject login with non-existent email', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@nowhere.com',
      password: 'Test1234',
    });
    expect(res.status).toBe(401);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 3. LOGOUT & TOKEN REVOCATION
// ════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/logout', () => {
  it('should logout and revoke token', async () => {
    // Get fresh token
    const loginRes = await request(app).post('/api/auth/login').send(adminCredentials);
    const token = loginRes.body.data.accessToken;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(204);

    // Using revoked token should fail
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(401);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 4. AUTH MIDDLEWARE — PROTECTED ROUTES
// ════════════════════════════════════════════════════════════════════════════
describe('Protected route access', () => {
  it('should return 401 when calling protected route without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('should return 401 with invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalidtoken');
    expect(res.status).toBe(401);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 5. REFRESH TOKEN
// ════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/refresh', () => {
  it('should issue new tokens with valid refresh token', async () => {
    const loginRes = await request(app).post('/api/auth/login').send(adminCredentials);
    const { refreshToken } = loginRes.body.data;

    const res = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('accessToken');
  });

  it('should reject with invalid refresh token', async () => {
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: 'badtoken' });
    expect(res.status).toBe(401);
  });
});
