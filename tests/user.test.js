'use strict';

const request = require('supertest');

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

const uniqueEmail = () => `crud_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`;

let adminToken, userToken, testUserId, normalUserId;

beforeAll(async () => {
  await db.sequelize.authenticate();

  // Login admin
  const adminRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@example.com', password: 'Admin1234' });
  adminToken = adminRes.body.data?.accessToken;

  // Create a regular user for tests
  const email = uniqueEmail();
  const regRes = await request(app).post('/api/auth/register').send({
    name: 'Regular Tester',
    email,
    password: 'User1234',
    role: 'user',
  });
  testUserId = regRes.body.data?.user?.id;

  // Login that user
  const userRes = await request(app).post('/api/auth/login').send({ email, password: 'User1234' });
  userToken = userRes.body.data?.accessToken;
  normalUserId = userRes.body.data?.user?.id;
});

afterAll(async () => {
  await db.sequelize.close();
});

// ════════════════════════════════════════════════════════════════════════════
// 1. GET /api/users — Admin only
// ════════════════════════════════════════════════════════════════════════════
describe('GET /api/users', () => {
  it('should return paginated users for admin', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('users');
    expect(res.body.data).toHaveProperty('pagination');
    expect(res.body.data.pagination).toHaveProperty('currentPage');
    expect(res.body.data.pagination).toHaveProperty('totalPages');
    expect(res.body.data.pagination).toHaveProperty('totalItems');
    expect(res.body.data.pagination).toHaveProperty('itemsPerPage');
  });

  it('should support pagination query params', async () => {
    const res = await request(app)
      .get('/api/users?page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.pagination.itemsPerPage).toBe(5);
    expect(res.body.data.pagination.currentPage).toBe(1);
  });

  it('should filter users by role', async () => {
    const res = await request(app)
      .get('/api/users?role=admin')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    res.body.data.users.forEach((u) => expect(u.role).toBe('admin'));
  });

  it('should return 403 when regular user calls admin-only route', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it('should return 401 without token', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 2. GET /api/users/:id
// ════════════════════════════════════════════════════════════════════════════
describe('GET /api/users/:id', () => {
  it('admin can get any user by id', async () => {
    const res = await request(app)
      .get(`/api/users/${normalUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user).not.toHaveProperty('password');
  });

  it('user can get their own account', async () => {
    const res = await request(app)
      .get(`/api/users/${normalUserId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
  });

  it('user cannot get another user account', async () => {
    const res = await request(app)
      .get('/api/users/1')
      .set('Authorization', `Bearer ${userToken}`);
    // 1 is the admin — different from normalUserId
    if (normalUserId !== 1) {
      expect(res.status).toBe(403);
    }
  });

  it('should return 404 for non-existent user', async () => {
    const res = await request(app)
      .get('/api/users/999999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 3. PUT /api/users/:id — Update
// ════════════════════════════════════════════════════════════════════════════
describe('PUT /api/users/:id', () => {
  it('user can update their own name', async () => {
    const res = await request(app)
      .put(`/api/users/${normalUserId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Updated Name' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Updated Name');
  });

  it('should reject update with invalid email', async () => {
    const res = await request(app)
      .put(`/api/users/${normalUserId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ email: 'bademail' });
    expect(res.status).toBe(400);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 4. PATCH /api/users/:id/status — Admin only
// ════════════════════════════════════════════════════════════════════════════
describe('PATCH /api/users/:id/status', () => {
  it('admin can disable a user account', async () => {
    const res = await request(app)
      .patch(`/api/users/${normalUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: false });
    expect(res.status).toBe(200);
    expect(res.body.data.user.is_active).toBe(false);
  });

  it('admin can re-enable a user account', async () => {
    const res = await request(app)
      .patch(`/api/users/${normalUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: true });
    expect(res.status).toBe(200);
    expect(res.body.data.user.is_active).toBe(true);
  });

  it('regular user cannot change status', async () => {
    const res = await request(app)
      .patch(`/api/users/${normalUserId}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ is_active: false });
    expect(res.status).toBe(403);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 5. DELETE /api/users/:id — Admin only
// ════════════════════════════════════════════════════════════════════════════
describe('DELETE /api/users/:id', () => {
  it('regular user cannot delete another user', async () => {
    const res = await request(app)
      .delete('/api/users/1')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it('admin can delete a user', async () => {
    // Create a disposable user
    const email = uniqueEmail();
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Disposable',
      email,
      password: 'Disp1234',
    });
    const uid = reg.body.data.user.id;

    const res = await request(app)
      .delete(`/api/users/${uid}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(204);
  });

  it('should return 404 when deleting non-existent user', async () => {
    const res = await request(app)
      .delete('/api/users/999999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});
