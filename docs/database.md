# Database Schema & Integrity Documentation

## 1. Relational Entity Relationship Model

```
 ┌───────────────┐        1:1       ┌───────────────┐
 │     User      ├─────────────────►│    Wallet     │
 └───────┬───────┘                  └───────┬───────┘
         │ 1:N                              │ 1:N
         │                                  ▼
         ├──────────────────────────►┌───────────────┐
         │                           │    Balance    │
         │                           └───────▲───────┘
         │ 1:N                               │
         ▼                                   │
 ┌───────────────┐                           │
 │ LedgerEntry   ├───────────────────────────┘
 └───────────────┘
         ▲
         │ 1:N
 ┌───────┴───────┐
 │     Trade     │
 └───────────────┘
```

## 2. Table Specifications

### 2.1. `users`
- Primary key: `id` (UUIDv4)
- Unique: `email` (case-normalized lowercase)
- Authentication: `password_hash` (Argon2id format `$argon2id$v=19$m=65536,t=3,p=4$...`)
- Role: `USER` | `ADMIN`
- Status: `ACTIVE` | `SUSPENDED`

### 2.2. `wallets` & `balances`
- Balances are strictly scoped to `(wallet_id, asset_id)` uniqueness.
- Fields: `available` (NUMERIC 36,18) and `locked` (NUMERIC 36,18).
- Invariant: `available >= 0` and `locked >= 0` enforced by `FinancialMath.isNonNegative()` and ACID transactions.

### 2.3. `ledger_entries` (Double-Entry Audit Journal)
- Immutable ledger journal documenting every credit and debit.
- Fields:
  - `user_id`
  - `balance_id`
  - `asset_symbol`
  - `amount_change` (Signed string with explicit `+` or `-` indicator)
  - `balance_after` (Snapshot of balance post-mutation)
  - `reference_type` (`DEPOSIT`, `WITHDRAWAL`, `TRADE_BUY`, `TRADE_SELL`, `TRADE_FEE`)
  - `reference_id` (Foreign ID pointing to the originating transaction or trade)

### 2.4. `trades`
- Authoritative record of completed matches.
- Stores: `side`, `price`, `quantity`, `total_value`, `fee`, `fee_asset`.

### 2.5. `price_history`
- Time-series ticks for candle and market trend visualization.
