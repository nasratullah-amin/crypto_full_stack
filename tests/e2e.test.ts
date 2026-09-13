import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';

describe('Comprehensive End-to-End Trading Lifecycle', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  const traderEmail = `e2e_trader_${Date.now()}@exchange.sim`;
  const traderPassword = 'E2E_Password123!Secure';
  const traderName = 'End-to-End Specialist';
  let authCookie = '';

  it('1. REGISTER new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: traderEmail,
        password: traderPassword,
        name: traderName,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(traderEmail.toLowerCase());
    authCookie = extractCookie(res);
    expect(authCookie).toBeTruthy();
  });

  it('2. LOGIN and verify session context', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: traderEmail,
        password: traderPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    authCookie = extractCookie(res);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', authCookie);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(traderEmail.toLowerCase());
  });

  it('3. WALLET: Check initial balance (10,000 starter USDT)', async () => {
    const res = await request(app)
      .get('/api/wallet')
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    const usdtBal = res.body.data.balances.find((b: any) => b.symbol === 'USDT');
    expect(parseFloat(usdtBal.available)).toBeGreaterThanOrEqual(10000);
  });

  it('4. DEPOSIT 1000 USDT and verify increase', async () => {
    const initialWallet = await request(app).get('/api/wallet').set('Cookie', authCookie);
    const initialUSDT = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);

    const depositRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Cookie', authCookie)
      .send({
        symbol: 'USDT',
        amount: '1000.00',
        notes: 'E2E funding test',
      });

    expect(depositRes.status).toBe(201);

    const afterWallet = await request(app).get('/api/wallet').set('Cookie', authCookie);
    const afterUSDT = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    expect(afterUSDT).toBeCloseTo(initialUSDT + 1000, 2);
  });

  it('5. MARKETS: Query live ticker markets', async () => {
    const res = await request(app).get('/api/markets');
    expect(res.status).toBe(200);
    expect(res.body.data.markets.length).toBeGreaterThanOrEqual(4);
    const btc = res.body.data.markets.find((m: any) => m.symbol === 'BTC');
    expect(btc).toBeDefined();
    expect(parseFloat(btc.price)).toBeGreaterThan(0);
  });

  it('6. BUY BTC and verify USDT decrease, BTC increase, trade, transaction, ledger, and notification', async () => {
    const initialWallet = await request(app).get('/api/wallet').set('Cookie', authCookie);
    const initialUSDT = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    const initialBTC = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);

    const buyRes = await request(app)
      .post('/api/trade/buy')
      .set('Cookie', authCookie)
      .send({
        symbol: 'BTC',
        quantity: '0.04',
      });

    expect(buyRes.status).toBe(201);
    expect(buyRes.body.data.trade.side).toBe('BUY');
    expect(buyRes.body.data.trade.quantity).toBe('0.04');

    // Verify balances
    const afterWallet = await request(app).get('/api/wallet').set('Cookie', authCookie);
    const afterUSDT = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);
    const afterBTC = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);

    expect(afterBTC).toBeCloseTo(initialBTC + 0.04, 5);
    expect(afterUSDT).toBeLessThan(initialUSDT);

    // Verify trade history
    const tradesRes = await request(app).get('/api/trade/history').set('Cookie', authCookie);
    expect(tradesRes.status).toBe(200);
    const latestTrade = tradesRes.body.data.trades[0];
    expect(latestTrade.side).toBe('BUY');

    // Verify transaction history
    const txRes = await request(app).get('/api/transactions').set('Cookie', authCookie);
    expect(txRes.status).toBe(200);
    expect(txRes.body.data.transactions.length).toBeGreaterThan(0);

    // Verify ledger audit trail
    const ledgerRes = await request(app).get('/api/wallet/ledger').set('Cookie', authCookie);
    expect(ledgerRes.status).toBe(200);
    expect(ledgerRes.body.data.entries.length).toBeGreaterThan(0);

    // Verify notification
    const notifRes = await request(app).get('/api/notifications').set('Cookie', authCookie);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.notifications.length).toBeGreaterThan(0);
  });

  it('7. PORTFOLIO: Verify metrics and allocation', async () => {
    const res = await request(app).get('/api/portfolio').set('Cookie', authCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.allocation.length).toBeGreaterThanOrEqual(1);
  });

  it('8. SELL BTC and verify balance changes', async () => {
    const initialWallet = await request(app).get('/api/wallet').set('Cookie', authCookie);
    const initialBTC = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);
    const initialUSDT = parseFloat(initialWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);

    const sellRes = await request(app)
      .post('/api/trade/sell')
      .set('Cookie', authCookie)
      .send({
        symbol: 'BTC',
        quantity: '0.02',
      });

    expect(sellRes.status).toBe(201);
    expect(sellRes.body.data.trade.side).toBe('SELL');

    const afterWallet = await request(app).get('/api/wallet').set('Cookie', authCookie);
    const afterBTC = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'BTC').available);
    const afterUSDT = parseFloat(afterWallet.body.data.balances.find((b: any) => b.symbol === 'USDT').available);

    expect(afterBTC).toBeCloseTo(initialBTC - 0.02, 5);
    expect(afterUSDT).toBeGreaterThan(initialUSDT);
  });

  it('9. Security Check: Standard USER cannot call ADMIN endpoints (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Cookie', authCookie);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('10. LOGOUT completes session termination', async () => {
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', authCookie);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });
});
