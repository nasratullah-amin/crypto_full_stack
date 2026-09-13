# Security Threat Model & Defense In Depth

## 1. Threat Mitigation Matrix

| Threat Category | Primary Risk | Mitigation Implementation |
|---|---|---|
| **Broken Authentication** | Credential stuffing, brute force, weak hashes | Argon2id hashing ($m=65536, t=3, p=4$), generic error messages, rate limiting on `/api/auth/*`. |
| **Session Hijacking** | XSS stealing credentials | Auth tokens delivered in `HttpOnly`, `SameSite=Lax`, `Secure` cookies with 24-hour expiration. |
| **Broken Object Level Auth (BOLA / IDOR)** | User A tampering with User B's records | Identity derived solely from validated server-side JWT session. Route parameters checked for user ownership before reads/writes. |
| **Mass Assignment** | Privilege escalation via `role` tampering | Strict Zod validation schemas stripping unrecognized properties and rejecting forbidden keys on updates. |
| **Double Spending & Concurrency Race** | Rapid simultaneous withdrawals exceeding balance | ACID transactions with database row-level locking / WAL isolation and server-side balance validation. |
| **Floating-Point Precision Vulnerabilities** | Rounding errors draining balances | Arbitrary precision mathematics via Decimal.js with 36-digit precision and `ROUND_HALF_UP` bankers rounding. |
| **Denial of Service (DoS)** | Endpoint flooding | Rate limiters on global `/api`, `/api/auth`, and `/api/trade` endpoints. |
| **Data Leakage & Verbose Errors** | Stack traces exposing internal database structure | Centralized error handler returning uniform error codes and sanitized human-readable messages. |

---

## 2. Invariants & Guarantees

1. **Non-Negative Balance Invariant**: Balances can NEVER be less than 0. Any mutation causing `balance < 0` triggers an automatic transaction rollback.
2. **Double-Entry Ledger Invariant**: Every mutation to a balance is linked to an immutable journal entry.
3. **Simulated Environment Guarantee**: The system operates exclusively with simulated currencies and market logic.
