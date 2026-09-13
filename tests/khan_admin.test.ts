import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment } from './helpers.ts';
import { prisma } from '../server/db/prisma.ts';

describe('Khan Exchange Admin Configuration & Security', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  it('should authenticate dedicated Khan Exchange Admin with configured credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@khanexchange.com',
      password: 'KhanExchange_Admin_2026!Secure',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('admin@khanexchange.com');
    expect(res.body.data.user.role).toBe('ADMIN');
    expect(res.body.data.token).toBeDefined();

    // Verify password hash is securely encrypted with salt and key
    const dbAdmin = await prisma.user.findUnique({ where: { email: 'admin@khanexchange.com' } });
    expect(dbAdmin?.passwordHash).not.toBe('KhanExchange_Admin_2026!Secure');
    expect(dbAdmin?.passwordHash.includes(':')).toBe(true);
  });

  it('should reject incorrect password attempts for admin', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@khanexchange.com',
      password: 'WrongPassword_2026!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should grant access to admin endpoints for admin@khanexchange.com', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin@khanexchange.com',
      password: 'KhanExchange_Admin_2026!Secure',
    });

    const token = loginRes.body.data.token;

    // 1. Get system stats
    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalUsers).toBeGreaterThan(0);
    expect(statsRes.body.data.totalTrades).toBeDefined();

    // 2. Get user list
    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${token}`);

    expect(usersRes.status).toBe(200);
    expect(Array.isArray(usersRes.body.data.users)).toBe(true);
    expect(usersRes.body.data.users.some((u: any) => u.email === 'admin@khanexchange.com')).toBe(true);
  });

  it('should prevent non-admin users from accessing administrative endpoints', async () => {
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'trader@exchange.sim',
      password: 'Trader123!Demo',
    });

    const userToken = userLogin.body.data.token;

    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });
});
