# Secure Crypto Exchange Simulator

An educational cryptocurrency exchange simulator featuring market simulation, wallet management, atomic trade execution, and double-entry audit ledgers.

> **EDUCATIONAL PURPOSE ONLY**: This application is strictly an educational simulator. It does not connect to real blockchains, fiat payment rails, or real financial institutions. All balances, trades, and market prices are simulated.

---

## Key Features

1. **Authoritative Trading Engine**
   - Atomic buy and sell order processing with strict server-side calculation.
   - Non-floating-point arbitrary precision arithmetic (`Decimal.js` with 36-decimal precision).
   - Real-time trading fee computation (0.1% default).

2. **Double-Entry Audit Ledger**
   - Every balance mutation records an immutable journal entry with before/after balances, asset symbols, and reference entities.

3. **Simulated Market Engine**
   - Deterministic price random walk with mean-reversion drift.
   - Continuous historical tick series for BTC, ETH, SOL, and USDT.

4. **Institutional-Grade Security**
   - Argon2id password hashing ($m=65536, t=3, p=4$).
   - JWT authentication via `HttpOnly`, `SameSite=Lax`, `Secure` cookies.
   - BOLA / IDOR protection across all resource access layers.
   - Granular rate limiting on general, authentication, and trading routes.
   - Strict Zod payload validation preventing mass assignment vulnerabilities.

5. **Administrative Governance**
   - User status management (`ACTIVE` / `SUSPENDED`).
   - Asset listing & tradability toggles.
   - System-wide transaction monitoring and aggregate volume statistics.

---

## Quick Start

### 1. Installation
```bash
npm install
```

### 2. Database Initialization
```bash
npx prisma db push
npm run prisma:seed
```

### 3. Run Development Server
```bash
npm run dev
```

### 4. Run Automated Test Suite
```bash
npm test
```

---

## Seed Accounts

- **Administrator**: `admin@exchange.sim` / `Admin123!Secure`
- **Demo Trader**: `trader@exchange.sim` / `Trader123!Demo` (Pre-funded with 10,000 USDT starter balance)
