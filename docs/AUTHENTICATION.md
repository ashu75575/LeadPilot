# Authentication & Security

This document describes the authentication and security controls verified in the LeadPilot backend.

## 1. Single-Operator Model

- There is **no public registration** endpoint or signup UI.
- Operator accounts are provisioned out-of-band using [seed-operator.js](../backend/src/scripts/seed-operator.js) (`npm run seed:operator` in `backend/`), which requires `OPERATOR_EMAIL` and `OPERATOR_PASSWORD` (minimum 8 characters).
- Only users with `isActive: true` and a valid `passwordHash` can sign in or hold active sessions.

![Operator Login](screenshots/login.png)

## 2. Password Hashing

- Implemented in [auth.js](../backend/src/modules/auth.js) using the `argon2` package with **Argon2id** (`type: argon2.argon2id`).
- Plaintext passwords are never stored or logged.
- `argon2.verify(hash, plainPassword)` wraps verification in a `try/catch` and returns `false` on malformed hashes.
- Re-running `seed:operator` updates `passwordChangedAt` on the user document, automatically invalidating any older sessions.

## 3. Session Creation & Verification

LeadPilot uses **opaque server-side sessions** (not JWTs):

1. On successful login (`POST /api/v1/auth/login`), [auth.js](../backend/src/modules/auth.js) generates 32 cryptographically random bytes (`crypto.randomBytes(32).toString('hex')`).
2. The raw token is sent to the browser in a cookie; only its **SHA-256 hex digest** (`hashSessionToken`) is stored in the `sessions` collection alongside `userId`, `createdAt`, and `expiresAt` (`SESSION_TTL_HOURS`, default `24`).
3. MongoDB automatically purges expired session documents via a TTL index on `sessions.expiresAt` (`expireAfterSeconds: 0`).
4. On protected routes, `requireAuth` in [requireAuth.js](../backend/src/middleware/requireAuth.js):
   - Reads `req.cookies[env.sessionCookieName]`.
   - Hashes the token with SHA-256 and queries `sessions` for `{ tokenHash, expiresAt: { $gt: now } }`.
   - Loads the active user (`isActive: true`) and verifies `session.createdAt >= operator.passwordChangedAt`.
   - If invalid or expired, deletes the session (if found), clears the cookie, and returns `401`.
5. On logout (`POST /api/v1/auth/logout`), the server deletes the matching `tokenHash` record from `sessions` and clears the cookie.

## 4. Cookie Configuration

Defined in `getSessionCookieOptions()` ([requireAuth.js](../backend/src/middleware/requireAuth.js#L9-L16)):

| Option | Value |
| --- | --- |
| Name | `env.sessionCookieName` (`leadpilot_session` default) |
| `httpOnly` | `true` (not accessible to client-side JavaScript) |
| `sameSite` | `'none'` when `NODE_ENV === 'production'`, `'lax'` otherwise |
| `secure` | `true` when `NODE_ENV === 'production'`, `false` otherwise |
| `path` | `'/'` |
| `expires` | `now + SESSION_TTL_HOURS * 60 * 60 * 1000` |

## 5. Login Rate Limiting & Demo Mode

- **`POST /api/v1/auth/login`** uses `express-rate-limit` ([auth.js](../backend/src/modules/auth.js#L154-L164)):
  - **Window:** 15 minutes (`15 * 60 * 1000` ms)
  - **Limit:** 10 requests per IP per window
  - **Headers:** `standardHeaders: true`, `legacyHeaders: false`
  - **Response on limit:** `429 Too Many Requests` with `{ success: false, message: 'Too many login attempts. Please try again later.', errors: [] }`.
- **Demo Mode (`GET /api/v1/auth/demo-status`, `POST /api/v1/auth/demo`):**
  - Enabled only when `DEMO_MODE=true` and `DEMO_OPERATOR_EMAIL` matches an active user in `users`.
  - `POST /api/v1/auth/demo` is rate-limited to **20 requests per 15 minutes** per IP.
  - When `DEMO_MODE=true`, `DELETE /api/v1/leads/:id` is blocked with `403 Forbidden`.

## 6. CORS & CSRF Origin Protection

- **Proxy Trust:** `app.set('trust proxy', 1)` in [app.js](../backend/src/app.js#L18) ensures secure cookies and rate-limiting client IPs work accurately behind reverse proxies (e.g., Render).
- **CORS ([app.js](../backend/src/app.js#L21-L26)):** Configured with `credentials: true` and `origin: env.frontendUrl` (trailing slashes stripped in [env.js](../backend/src/config/env.js#L6-L9)).
- **CSRF Origin Check (`verifyCsrfOrigin`):** Applied globally in [app.js](../backend/src/app.js#L29). For all mutating HTTP methods (everything except `GET`, `HEAD`, `OPTIONS`), if an `Origin` header is present and `origin !== env.frontendUrl`, the server immediately returns `403 Forbidden` (`Forbidden origin`).

## 7. HTTP Security Headers, Payload Limits & Error Handling

- **Security Headers:** `helmet()` is registered globally in [app.js](../backend/src/app.js#L18).
- **JSON Body Limit:** `express.json({ limit: '100kb' })` caps request payloads at 100 KB.
- **Input Validation:** Every module validates request bodies, query parameters, and `ObjectId` route parameters (`parseObjectId`) before database operations, returning structured `400` field errors. Regex searches escape special characters via `escapeRegex` in [http.js](../backend/src/utils/http.js).
- **Production Error Masking:** [errorHandler.js](../backend/src/middleware/errorHandler.js) masks `5xx` error messages as `'Internal server error'` when `NODE_ENV === 'production'`.
