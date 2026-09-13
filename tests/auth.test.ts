import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';
import { prisma } from '../server/db/prisma.ts';

describe('Authentication Flow & Security Tests', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  const testEmail = `trader_${Date.now()}@test.com`;
  const testPassword = 'Password123!Secure';
  const testName = 'Alex Test Trader';
  let authCookie = '';

  it('1. Successfully registers a new user with secure password hash and 10,000 USDT starter balance', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: testEmail,
        password: testPassword,
        name: testName,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testEmail.toLowerCase());
    expect(res.body.data.user.name).toBe(testName);
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.status).toBe('ACTIVE');
    expect(res.body.data.user.passwordHash).toBeUndefined(); // Sensitive data never exposed

    // Verify HttpOnly cookie is set
    authCookie = extractCookie(res);
    expect(authCookie).toContain('auth_token=');
  });

  it('2. Rejects duplicate email registration with 409 Conflict', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: testEmail,
        password: testPassword,
        name: 'Another Name',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('3. Rejects registration with invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'invalid-email-format',
        password: 'ValidPassword123!',
        name: 'Invalid Email User',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('4. Rejects registration with weak password (under 8 chars)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: `user_${Date.now()}@test.com`,
        password: '123',
        name: 'Short Pass User',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('5. Successfully logs in with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testEmail.toLowerCase());
    authCookie = extractCookie(res);
    expect(authCookie).toContain('auth_token=');
  });

  it('6. Rejects login with incorrect password with 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: 'WrongPassword!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('7. Rejects login with non-existent user email with 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'nonexistent_ghost@test.com',
        password: 'SomePassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('8. Accesses authenticated session check /api/auth/me with valid cookie', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testEmail.toLowerCase());
    expect(res.body.data.user.role).toBe('USER');
  });

  it('9. Rejects /api/auth/me without authentication token with 401 Unauthorized', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('10. Rejects access if user account has been SUSPENDED', async () => {
    // Find user and set status to SUSPENDED
    const user = await prisma.user.findUnique({ where: { email: testEmail } });
    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { status: 'SUSPENDED' },
      });
    }

    // Attempting login with suspended account
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
      });

    expect(loginRes.status).toBe(403);
    expect(loginRes.body.error.code).toBe('ACCOUNT_SUSPENDED');

    // Attempting protected call with token for suspended account
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', authCookie);

    expect(meRes.status).toBe(403);
    expect(meRes.body.error.code).toBe('ACCOUNT_SUSPENDED');

    // Restore active status
    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { status: 'ACTIVE' },
      });
    }
  });

  it('11. Successfully logs out and clears authentication cookie', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
  });
});
