# API Reference — Secure Crypto Exchange Simulator

All endpoints respond with the uniform envelope:
```json
{
  "success": true,
  "data": { ... },
  "meta": { ... }
}
```

Or on error:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable safe error message",
    "details": []
  }
}
```

---

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register new user account | No |
| `POST` | `/api/auth/login` | Login and set HttpOnly auth cookie | No |
| `POST` | `/api/auth/logout` | Invalidate cookie and logout | No |
| `GET` | `/api/auth/me` | Retrieve authenticated user context | Yes (`USER`/`ADMIN`) |

---

## 2. User Profile (`/api/user`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/user/me` | Fetch user profile | Yes |
| `PATCH` | `/api/user/profile` | Update profile (whitelisted fields) | Yes |
| `PATCH` | `/api/user/password` | Change password with current password verification | Yes |

---

## 3. Markets & Assets (`/api/markets`, `/api/assets`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/assets` | List tradable assets | No |
| `GET` | `/api/assets/:id` | Get single asset details | No |
| `GET` | `/api/markets` | 24h market ticker overview | No |
| `GET` | `/api/markets/:symbol/history` | Historical price candle series | No |

---

## 4. Wallet & Balances (`/api/wallet`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/wallet` | Fetch wallet balances & estimated value | Yes |
| `POST` | `/api/wallet/deposit` | Submit simulated deposit | Yes |
| `POST` | `/api/wallet/withdraw` | Submit simulated withdrawal | Yes |
| `GET` | `/api/wallet/ledger` | Query double-entry audit journal | Yes |

---

## 5. Trading Engine (`/api/trade`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/trade/buy` | Execute atomic market BUY order | Yes |
| `POST` | `/api/trade/sell` | Execute atomic market SELL order | Yes |
| `GET` | `/api/trade/history` | Query user's executed trade history | Yes |

---

## 6. Transactions & Portfolio (`/api/transactions`, `/api/portfolio`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/transactions` | Filter & paginate user transactions | Yes |
| `GET` | `/api/portfolio` | Real-time portfolio valuation & P/L metrics | Yes |
| `GET` | `/api/notifications` | User notifications feed | Yes |
| `PATCH` | `/api/notifications/:id/read` | Mark single notification as read | Yes |
| `PATCH` | `/api/notifications/read-all` | Mark all notifications as read | Yes |

---

## 7. Administrative API (`/api/admin`)

*Strictly restricted to users with `role === "ADMIN"`.*

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/admin/users` | List & filter platform users | Yes (ADMIN) |
| `PATCH` | `/api/admin/users/:id/status` | Update user status (`ACTIVE` / `SUSPENDED`) | Yes (ADMIN) |
| `GET` | `/api/admin/assets` | List platform assets | Yes (ADMIN) |
| `PATCH` | `/api/admin/assets/:id/status` | Toggle asset tradability | Yes (ADMIN) |
| `GET` | `/api/admin/transactions` | System-wide transaction monitor | Yes (ADMIN) |
| `GET` | `/api/admin/stats` | Platform aggregated volume & user stats | Yes (ADMIN) |
