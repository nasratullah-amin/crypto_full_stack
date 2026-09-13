import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';
import { prisma } from '../server/db/prisma.ts';

describe('Admin Governance & System Monitoring', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  let adminCookie = '';
  const adminEmail = 'admin@exchange.sim';

  it('1. Login as compliance admin', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: 'Admin123!Secure' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('ADMIN');
    adminCookie = extractCookie(res);
  });

  it('2. List platform users with pagination and search', async () => {
    const res = await request(app)
      .get('/api/admin/users?page=1&limit=10')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.users.length).toBeGreaterThan(0);
    expect(res.body.data.pagination).toBeDefined();
  });

  it('3. Suspend and Reactivate a trader account', async () => {
    const userToSuspend = await prisma.user.findFirst({ where: { role: 'USER' } });
    expect(userToSuspend).toBeDefined();

    // Suspend user
    const suspendRes = await request(app)
      .patch(`/api/admin/users/${userToSuspend!.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'SUSPENDED' });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.user.status).toBe('SUSPENDED');

    // Reactivate user
    const activateRes = await request(app)
      .patch(`/api/admin/users/${userToSuspend!.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'ACTIVE' });

    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.user.status).toBe('ACTIVE');
  });

  it('4. Admin cannot suspend their own admin account', async () => {
    const adminUser = await prisma.user.findUnique({ where: { email: adminEmail } });

    const res = await request(app)
      .patch(`/api/admin/users/${adminUser!.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'SUSPENDED' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SELF_ACTION_FORBIDDEN');
  });

  it('5. Toggle asset tradability', async () => {
    const asset = await prisma.asset.findFirst();

    const haltRes = await request(app)
      .patch(`/api/admin/assets/${asset!.id}/status`)
      .set('Cookie', adminCookie)
      .send({ isTradable: false });

    expect(haltRes.status).toBe(200);
    expect(haltRes.body.data.asset.isTradable).toBe(false);

    // Restore
    const resumeRes = await request(app)
      .patch(`/api/admin/assets/${asset!.id}/status`)
      .set('Cookie', adminCookie)
      .send({ isTradable: true });

    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.asset.isTradable).toBe(true);
  });

  it('6. Fetch platform aggregate stats', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.totalUsers).toBeGreaterThan(0);
    expect(res.body.data.activeAssetsCount).toBeGreaterThan(0);
  });
});
