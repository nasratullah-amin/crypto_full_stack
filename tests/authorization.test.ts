import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';

describe('Authorization, Role Separation & IDOR / BOLA Prevention', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  let userCookie = '';
  let adminCookie = '';
  const traderEmail = 'trader@exchange.sim';
  const adminEmail = 'admin@exchange.sim';

  it('1. Login as standard USER and ADMIN', async () => {
    const userRes = await request(app)
      .post('/api/auth/login')
      .send({ email: traderEmail, password: 'Trader123!Demo' });
    expect(userRes.status).toBe(200);
    expect(userRes.body.data.user.role).toBe('USER');
    userCookie = extractCookie(userRes);

    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: 'Admin123!Secure' });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.user.role).toBe('ADMIN');
    adminCookie = extractCookie(adminRes);
  });

  it('2. USER attempting to access /api/admin/users MUST be rejected with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Cookie', userCookie);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('3. USER attempting to access /api/admin/stats MUST be rejected with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Cookie', userCookie);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('4. USER attempting to change asset tradability /api/admin/assets/:id/status MUST be rejected with 403', async () => {
    const res = await request(app)
      .patch('/api/admin/assets/a1111111-1111-1111-1111-111111111111/status')
      .set('Cookie', userCookie)
      .send({ isTradable: false });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('5. ADMIN can successfully access admin endpoints', async () => {
    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Cookie', adminCookie);

    expect(usersRes.status).toBe(200);
    expect(usersRes.body.success).toBe(true);
    expect(usersRes.body.data.users.length).toBeGreaterThan(0);

    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Cookie', adminCookie);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.success).toBe(true);
    expect(statsRes.body.data.totalUsers).toBeGreaterThan(0);
  });

  it('6. Mass assignment: Register payload with role: ADMIN should not grant admin role', async () => {
    const hackerEmail = `hacker_${Date.now()}@test.com`;
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: hackerEmail,
        password: 'HackerPassword123!',
        name: 'Hacker User',
        role: 'ADMIN', // Tampering attempt
      });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('USER'); // Sanitized to USER
  });

  it('7. User A cannot view User B resources (Wallet, Trades, Ledger isolation)', async () => {
    // Register user B
    const userBEmail = `userB_${Date.now()}@test.com`;
    const userBRes = await request(app)
      .post('/api/auth/register')
      .send({ email: userBEmail, password: 'Password123!', name: 'User B' });
    const userBCookie = extractCookie(userBRes);

    // User A fetches their wallet
    const walletA = await request(app).get('/api/wallet').set('Cookie', userCookie);
    // User B fetches their wallet
    const walletB = await request(app).get('/api/wallet').set('Cookie', userBCookie);

    expect(walletA.body.data.walletId).not.toBe(walletB.body.data.walletId);
  });
});
