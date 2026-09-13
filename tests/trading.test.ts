import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';
import { prisma } from '../server/db/prisma.ts';

describe('Trading Engine, Order Execution & Financial Math Precision', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  let userCookie = '';
  const testEmail = `trader_engine_${Date.now()}@test.com`;

  it('1. Register trader with initial 10,000 USDT', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ email: testEmail, password: 'Password123!Secure', name: 'Trading Specialist' });
    expect(regRes.status).toBe(201);
    userCookie = extractCookie(regRes);
  });

  it('2. Authoritative market BUY order for 0.05 BTC', async () => {
    // Check initial BTC and USDT
    const initialWallet = await request(app).get('/api/wallet').set('Cookie', userCookie);
    const initialUSDT = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    const initialBTC = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);

    const btcAsset = await prisma.asset.findUnique({ where: { symbol: 'BTC' } });
    const btcPrice = parseFloat(btcAsset!.currentPrice);

    const res = await request(app)
      .post('/api/trade/buy')
      .set('Cookie', userCookie)
      .send({
        symbol: 'BTC',
        quantity: '0.05',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.trade.side).toBe('BUY');
    expect(res.body.data.trade.quantity).toBe('0.05');
    expect(parseFloat(res.body.data.trade.fee)).toBeGreaterThan(0); // 0.1% fee calculated
    expect(res.body.data.trade.totalValue).toBeDefined();

    // Verify wallet updated accurately
    const afterWallet = await request(app).get('/api/wallet').set('Cookie', userCookie);
    const afterUSDT = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    const afterBTC = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);

    expect(afterBTC).toBeCloseTo(initialBTC + 0.05, 5);
    expect(afterUSDT).toBeLessThan(initialUSDT);
  });

  it('3. Authoritative market SELL order for 0.02 BTC', async () => {
    const initialWallet = await request(app).get('/api/wallet').set('Cookie', userCookie);
    const initialUSDT = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    const initialBTC = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);

    const res = await request(app)
      .post('/api/trade/sell')
      .set('Cookie', userCookie)
      .send({
        symbol: 'BTC',
        quantity: '0.02',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.trade.side).toBe('SELL');
    expect(res.body.data.trade.quantity).toBe('0.02');

    const afterWallet = await request(app).get('/api/wallet').set('Cookie', userCookie);
    const afterUSDT = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    const afterBTC = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);

    expect(afterBTC).toBeCloseTo(initialBTC - 0.02, 5);
    expect(afterUSDT).toBeGreaterThan(initialUSDT);
  });

  it('4. Rejects BUY order with insufficient USDT balance', async () => {
    const res = await request(app)
      .post('/api/trade/buy')
      .set('Cookie', userCookie)
      .send({
        symbol: 'BTC',
        quantity: '1000.00', // 1000 BTC costs ~$64,000,000, user has ~$10,000
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INSUFFICIENT_FUNDS');
  });

  it('5. Rejects SELL order with insufficient crypto balance', async () => {
    const res = await request(app)
      .post('/api/trade/sell')
      .set('Cookie', userCookie)
      .send({
        symbol: 'SOL',
        quantity: '500.00', // User has 0 SOL
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INSUFFICIENT_FUNDS');
  });

  it('6. Rejects trading USDT against USDT', async () => {
    const res = await request(app)
      .post('/api/trade/buy')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        quantity: '100',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('7. Rejects trading non-tradable halted asset', async () => {
    // Temporarily halt ADA asset
    const ada = await prisma.asset.findUnique({ where: { symbol: 'ADA' } });
    if (ada) {
      await prisma.asset.update({ where: { id: ada.id }, data: { isTradable: false } });
    }

    const res = await request(app)
      .post('/api/trade/buy')
      .set('Cookie', userCookie)
      .send({
        symbol: 'ADA',
        quantity: '100',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ASSET_NOT_TRADABLE');

    // Restore tradable
    if (ada) {
      await prisma.asset.update({ where: { id: ada.id }, data: { isTradable: true } });
    }
  });

  it('8. Verifies trade history logs all completed user trades', async () => {
    const res = await request(app)
      .get('/api/trade/history')
      .set('Cookie', userCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.trades.length).toBeGreaterThanOrEqual(2);
  });

  it('9. Concurrency test: Multiple simultaneous trade orders cannot overdraw balance', async () => {
    // Fire 5 simultaneous sell orders for 0.05 BTC each when user only has ~0.03 BTC
    const promises = Array.from({ length: 5 }).map(() =>
      request(app)
        .post('/api/trade/sell')
        .set('Cookie', userCookie)
        .send({ symbol: 'BTC', quantity: '0.02' })
    );

    const results = await Promise.all(promises);
    const successCount = results.filter((r) => r.status === 201).length;
    const failCount = results.filter((r) => r.status === 400).length;

    // At most 1 or 2 can succeed, remaining must fail due to balance checks
    expect(successCount).toBeGreaterThanOrEqual(1);
    expect(failCount).toBeGreaterThanOrEqual(1);

    // Final balance check: BTC balance must be >= 0 (no negative balances)
    const walletRes = await request(app).get('/api/wallet').set('Cookie', userCookie);
    const btcBal = parseFloat(walletRes.body.data.balances.find((b: any) => b.symbol === 'BTC').available);
    expect(btcBal).toBeGreaterThanOrEqual(0);
  });

  it('10. Executes limit order with deterministic price calculation', async () => {
    const res = await request(app)
      .post('/api/trade/execute')
      .set('Cookie', userCookie)
      .send({
        symbol: 'BTC',
        side: 'BUY',
        quantity: '0.01',
        orderType: 'LIMIT',
        limitPrice: '99000.00',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.trade.side).toBe('BUY');
    expect(parseFloat(res.body.data.trade.price)).toBeLessThanOrEqual(99000.0);
  });
});
