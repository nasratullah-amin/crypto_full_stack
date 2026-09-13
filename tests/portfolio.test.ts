import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';

describe('Portfolio Metrics & Asset Allocation', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  let userCookie = '';
  const testEmail = `portfolio_user_${Date.now()}@test.com`;

  it('1. Create user and verify initial portfolio state', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ email: testEmail, password: 'Password123!Secure', name: 'Portfolio Analyst' });
    userCookie = extractCookie(regRes);

    const res = await request(app)
      .get('/api/portfolio')
      .set('Cookie', userCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalEstimatedUSDT).toBeDefined();
    expect(parseFloat(res.body.data.totalEstimatedUSDT)).toBeGreaterThanOrEqual(10000);
    expect(Array.isArray(res.body.data.allocation)).toBe(true);
  });

  it('2. Execute trade and verify updated asset allocation', async () => {
    await request(app)
      .post('/api/trade/buy')
      .set('Cookie', userCookie)
      .send({ symbol: 'ETH', quantity: '0.5' });

    const res = await request(app)
      .get('/api/portfolio')
      .set('Cookie', userCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.tradesCount).toBe(1);
    const ethAllocation = res.body.data.allocation.find((a: any) => a.symbol === 'ETH');
    expect(ethAllocation).toBeDefined();
    expect(parseFloat(ethAllocation.amount)).toBe(0.5);
    expect(parseFloat(ethAllocation.percentage)).toBeGreaterThan(0);
  });
});
