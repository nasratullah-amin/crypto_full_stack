# System Architecture — Secure Crypto Exchange Simulator

## 1. System Overview

The **Secure Crypto Exchange Simulator** is an educational, zero-risk cryptocurrency exchange platform designed to demonstrate institutional-grade financial architecture, double-entry audit journals, deterministic market pricing simulation, and defense-in-depth security principles.

> **CRITICAL COMPLIANCE NOTICE**: All financial assets, market prices, deposits, withdrawals, and trades are strictly simulated. The system contains NO integration with blockchain nodes, private keys, fiat gateways, or real banking networks.

---

## 2. Architectural Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React 19 + Vite)                │
│   Zustand Store • Recharts Visualizer • Tailwind CSS UI     │
└──────────────────────────────┬──────────────────────────────┘
                               │ JSON / REST (HttpOnly Cookie Auth)
┌──────────────────────────────▼──────────────────────────────┐
│                  Express Gateway & Security                 │
│   Helmet • CORS • Rate Limiters • Zod Schemas • Pino Logger  │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                    Application Core Services                │
│   AuthService • TradingEngine • WalletService • LedgerService│
│   PortfolioEngine • MarketSimulator • AdminGovernance       │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│              Financial Math Layer (Decimal.js)              │
│       Non-floating-point 36-decimal Arbitrary Precision     │
└──────────────────────────────┬──────────────────────────────┘
                               │ Atomic ACID Transactions
┌──────────────────────────────▼──────────────────────────────┐
│              Data Persistence Layer (Prisma ORM)            │
│          PostgreSQL 18 with Strict Foreign Keys & Indexes    │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Core Engine Components

### 3.1. Authoritative Trading Engine
- All balance computations and trade fee calculations are executed server-side inside atomic database transactions.
- Frontends never provide trade execution prices or resulting balances.
- Buy orders deduct the quote asset (`USDT`) and fee atomically while crediting base asset units (`BTC`, `ETH`, `SOL`).
- Sell orders deduct base assets and credit quote proceeds net of trading fees.

### 3.2. Double-Entry Audit Ledger
- Every balance alteration (Deposit, Withdrawal, Trade Buy, Trade Sell, Fee Assessment) automatically generates an immutable ledger journal record containing:
  - User identity
  - Balance identifier
  - Asset symbol
  - Signed amount change (`+X.XXXXXXXX` or `-X.XXXXXXXX`)
  - Snapshot balance after change
  - Reference transaction or trade identifier

### 3.3. Simulated Market Price Engine
- Deterministic random walk with mean-reversion drift.
- Periodic price ticks generate continuous historical time-series points stored in `price_history`.
- Zero-drift guarantee: assets maintain non-negative floor constraints (`>= $0.01`).

---

## 4. Security Architecture

- **Authentication**: Argon2 password hashing (timeCost: 3, memoryCost: 64MB) + JWT tokens stored in HttpOnly cookies with `SameSite=Lax` / `Secure`.
- **Authorization**: Role-based access control (`USER`, `ADMIN`) enforced via middleware on all protected API routes.
- **IDOR / BOLA Prevention**: Resource ownership verified server-side using claims extracted from JWT authentication context.
- **Mass Assignment Protection**: Explicit field whitelisting using Zod schemas with strict mode to reject unexpected payloads.
