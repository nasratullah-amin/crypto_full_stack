import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment, extractCookie } from './helpers.ts';

describe('Wallet, Deposits, Withdrawals & Ledger Audit Integrity', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  let userCookie = '';
  const testEmail = `wallet_test_${Date.now()}@test.com`;

  it('1. Setup fresh user for wallet tests', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ email: testEmail, password: 'Password123!Secure', name: 'Wallet Tester' });
    expect(regRes.status).toBe(201);
    userCookie = extractCookie(regRes);
  });

  it('2. Fetch initial wallet overview (starts with 10,000 USDT)', async () => {
    const res = await request(app)
      .get('/api/wallet')
      .set('Cookie', userCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const usdtBalance = res.body.data.balances.find((b: any) => b.symbol === 'USDT');
    expect(usdtBalance).toBeDefined();
    expect(parseFloat(usdtBalance.available)).toBeGreaterThanOrEqual(10000);
  });

  it('3. Successful simulated deposit of 500 USDT', async () => {
    const res = await request(app)
      .post('/api/wallet/deposit')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '500.00',
        notes: 'Simulated funding test',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.transaction.type).toBe('DEPOSIT');
    expect(res.body.data.transaction.amount).toBe('500.00');

    // Verify balance increased
    const walletRes = await request(app).get('/api/wallet').set('Cookie', userCookie);
    const usdt = walletRes.body.data.balances.find((b: any) => b.symbol === 'USDT');
    expect(parseFloat(usdt.available)).toBeGreaterThanOrEqual(10500);
  });

  it('4. Rejects deposit with zero amount', async () => {
    const res = await request(app)
      .post('/api/wallet/deposit')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '0.00',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('5. Rejects deposit with negative amount', async () => {
    const res = await request(app)
      .post('/api/wallet/deposit')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '-100.00',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('6. Rejects deposit with invalid non-numeric amount', async () => {
    const res = await request(app)
      .post('/api/wallet/deposit')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: 'invalid_number',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('7. Rejects deposit exceeding maximum deposit limit ($1,000,000)', async () => {
    const res = await request(app)
      .post('/api/wallet/deposit')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '10000000.00',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('8. Successful simulated withdrawal of 200 USDT', async () => {
    const res = await request(app)
      .post('/api/wallet/withdraw')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '200.00',
        destinationAddress: '0x71C...DemoEthAddress991',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.transaction.type).toBe('WITHDRAWAL');
    expect(res.body.data.transaction.amount).toBe('200.00');
  });

  it('9. Rejects withdrawal exceeding available balance (insufficient funds)', async () => {
    const res = await request(app)
      .post('/api/wallet/withdraw')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '999999999.00',
        destinationAddress: '0x71C...DemoEthAddress991',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INSUFFICIENT_FUNDS');
  });

  it('10. Rejects withdrawal with invalid destination address', async () => {
    const res = await request(app)
      .post('/api/wallet/withdraw')
      .set('Cookie', userCookie)
      .send({
        symbol: 'USDT',
        amount: '50.00',
        destinationAddress: '123', // Too short
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('11. Verifies immutable ledger entries created for deposit and withdrawal', async () => {
    const res = await request(app)
      .get('/api/wallet/ledger')
      .set('Cookie', userCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.entries.length).toBeGreaterThanOrEqual(2);

    const depositEntry = res.body.data.entries.find((e: any) => e.referenceType === 'DEPOSIT');
    const withdrawEntry = res.body.data.entries.find((e: any) => e.referenceType === 'WITHDRAWAL');

    expect(depositEntry).toBeDefined();
    expect(depositEntry.amountChange).toContain('+500');
    expect(withdrawEntry).toBeDefined();
    expect(withdrawEntry.amountChange).toContain('-200');
  });
});
