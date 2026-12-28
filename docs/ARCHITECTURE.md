# Architecture

LeadPilot is a full-stack web application with a Next.js App Router frontend and an Express 5 + MongoDB REST backend.

## High-Level System Architecture

```mermaid
flowchart LR
    Browser["Operator Browser"] -->|"Next.js App (localhost:3000)"| Frontend["Frontend UI (Next.js 16 / React 19)"]
    Frontend -->|"REST JSON + httpOnly Cookie (credentials: include)"| Backend["Backend API (Express 5 / localhost:5001)"]
    Backend -->|"Official MongoDB Driver (v7) + Transactions"| MongoDB[("MongoDB Replica Set")]
```

## Frontend Structure (`frontend/`)

- **App Router (`app/`):**
  - `app/page.tsx` — Public LeadPilot landing page (`/`) with interactive product/AI proposal demos (`components/landing/*`) and Open Graph screenshots (`public/screenshots/*`).
  - `app/login/` — Public operator & demo sign-in page (`LoginClient`).
  - `app/(app)/` — Authenticated application shell (`AppShell`, `AppSidebar`, `AppHeader`) wrapping:
    - `dashboard/` — Operational metrics, pipeline status bar, recent activity, and follow-up queue.
    - `leads/` and `leads/[id]/` — Lead directory, filters, creation/edit dialogs, status transition modal, and per-lead detail/timeline page.
    - `follow-ups/` — Follow-up queue across `overdue`, `today`, `upcoming`, `completed`, `cancelled`, and `all` views.
    - `reports/` — Period-bounded reporting (`today`, `7d`, `this_month`, `30d`, `all`) with daily trend, source analysis, and course breakdown.
    - `ai-assistant/` — Conversational AI Assistant with SSE streaming, sanitized GFM/UI blocks, Lead Cards, and `ActionProposalCard` approvals.
    - `settings/` — Theme preference (`light`, `dark`, `system` via `ThemeProvider`) and live backend health status (`BackendStatus`).
- **API Client (`lib/`):**
  - `lib/api.ts` — Central `apiFetch` wrapper setting `credentials: "include"` and `Content-Type: application/json`, throwing typed `ApiError` instances on non-2xx responses.
  - `lib/followups-api.ts` — Typed functions and interfaces for leads, follow-ups, activities, and dashboard/reports summaries.
  - `lib/ai-api.ts` — Typed REST & SSE (`ReadableStream`) client for AI Assistant, conversations, message drafts, and action proposals.
  - `lib/datetime.ts` — Business-timezone date formatting (`Asia/Kolkata` default).

## Backend Structure (`backend/src/`)

- **Entrypoint & App Factory:**
  - `server.js` — Connects to MongoDB, starts the Express HTTP server on `env.port` (`5001` default), and handles graceful `SIGINT`/`SIGTERM` shutdown.
  - `app.js` — Sets `trust proxy` (`1`), and configures `helmet`, `cors`, `express.json({ limit: '100kb' })`, `cookieParser`, `verifyCsrfOrigin`, health endpoints, `/api/v1/*` routers, `notFoundHandler`, and `errorHandler`.
- **Single-File Domain Modules (`modules/`):**
  Each module co-locates its input validation, business/database service logic, and Express router in one file:
  - `modules/auth.js` — Login validation, Argon2id hashing/verification, session creation/deletion, `/api/v1/auth/*` routes.
  - `modules/leads.js` — Catalog defaults, duplicate mobile lookup, CRUD, status transitions, archive/restore/delete, `/api/v1/leads/*` routes.
  - `modules/followups.js` — Scheduling, editing, completing, rescheduling, cancelling, view filtering, `/api/v1/followups/*` routes.
  - `modules/activities.js` — Shared `appendActivity` helper, manual communication logging, timeline listing, `/api/v1/leads/:leadId/activities/*` routes.
  - `modules/dashboard.js` — Period resolution and MongoDB aggregations for both Dashboard and Reports (`GET /api/v1/dashboard`).
  - `modules/ai.js` — Groq SDK client, system prompt, Zod-validated tool registry, SSE/JSON orchestration loops, message draft generation, approval-gated proposals, and `/api/v1/ai/*` routes.
- **Infrastructure:**
  - `config/env.js` — Environment variable defaults and parsing.
  - `config/db.js` — `MongoClient` singleton, `ensureIndexes`, `runInTransaction`, `pingDatabase`.
  - `middleware/requireAuth.js` — Session token hashing, environment-aware cookie options (`SameSite=None; Secure` in production), `verifyCsrfOrigin`, `requireAuth`.
  - `middleware/errorHandler.js` — Standardized JSON error responses.
  - `utils/http.js` & `utils/timezone.js` — `createHttpError`, `parseObjectId`, `normalizeMobile`, and `Intl.DateTimeFormat`-based timezone boundary calculations.

## Database Architecture

- Uses the official `mongodb` Node.js driver directly (no ODM/Mongoose).
- Indexes are created idempotently at startup via `ensureIndexes(db)` in [db.js](../backend/src/config/db.js).
- Multi-document writes (e.g., creating a lead + writing `LEAD_CREATED`, changing lead status + cancelling pending follow-ups + writing `LEAD_CONVERTED`/`LEAD_LOST`, rescheduling a follow-up) execute inside `runInTransaction`, which requires a MongoDB replica set.

## Authentication Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant API as Express API (/api/v1/auth)
    participant DB as MongoDB (users, sessions)

    B->>API: POST /api/v1/auth/login (email, password)
    API->>DB: Find active user by lowercase email
    API->>API: Verify password with Argon2id
    API->>DB: Insert session (userId, sha256(token), expiresAt)
    API-->>B: 200 OK + Set-Cookie (leadpilot_session, httpOnly)
    B->>API: Subsequent API requests (with cookie)
    API->>DB: Lookup sha256(cookie) in sessions (expiresAt > now)
    API->>DB: Verify active user & passwordChangedAt <= session.createdAt
    API-->>B: 200 OK (authorized response)
```

## Frontend-to-Backend Communication

- The frontend is served on `http://localhost:3000` and calls the backend directly at `NEXT_PUBLIC_API_URL` (default `http://localhost:5001`).
- Every request uses `credentials: "include"` so the `httpOnly` session cookie is sent cross-origin.
- The backend enforces `cors` with `credentials: true` and `verifyCsrfOrigin` on mutating requests.

## Key Architectural Decisions

1. **Snapshot References on Leads:** `leads` stores `{ courseId, nameSnapshot }` and `{ sourceId, nameSnapshot }` so historical reporting and lead views remain intact even if catalog entries change later.
2. **Derived `OVERDUE` Follow-Up Status:** Follow-ups only persist `PENDING`, `COMPLETED`, or `CANCELLED`. `OVERDUE` is computed at read time (`status === 'PENDING' && scheduledAt < now`), avoiding background cron jobs to mutate stale statuses.
3. **Immutable Activity Log:** `activities` has no update or delete API routes; all system transitions and manual communications are append-only.
4. **Separated Dashboard & Reports:** Dashboard displays current operational state (7 core metrics + follow-up queue), while Reports consumes period-bounded aggregations (`today`, `7d`, `this_month`, `30d`, `all`) from `GET /api/v1/dashboard`.
5. **DST-Safe Business Timezone Calculations:** [timezone.js](../backend/src/utils/timezone.js) computes day and date-range UTC boundaries using `Intl.DateTimeFormat` for the configured institute timezone (`Asia/Kolkata` by default, or `appsettings.preferences.timezone` if present).
6. **Untrusted-LLM & Approval-Gated AI Layer:** [ai.js](../backend/src/modules/ai.js) restricts the model to an explicit Zod-validated tool registry (`read` and `propose` permissions), streams tokens via SSE (`/api/v1/ai/assistant/stream`) with `AbortSignal` cancellation, and requires explicit operator approval (`POST /api/v1/ai/proposals/:id/approve`) with 15-minute expiry and lead-state revalidation before executing CRM writes.
