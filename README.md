# LeadPilot
### An open-source, AI-powered lead management system for small businesses.

A single-operator Lead Management System (CRM) built for coaching institutes to centralize student enquiries, course interest, follow-up scheduling, communication history, admission outcomes, and reporting.

## Problem Statement & Objectives

Coaching institutes often track student enquiries across spreadsheets, paper registers, and messaging apps, leading to missed callbacks, duplicate enquiries, and poor visibility into conversion rates.

LeadPilot solves this with a unified operational workspace designed to:

- Capture and deduplicate student enquiries with normalized mobile matching.
- Separate **lead pipeline status** from **follow-up task status** and **admission/loss outcomes**.
- Maintain an immutable, chronological communication and audit timeline for every lead.
- Surface overdue and due-today callbacks on an operational dashboard.
- Provide period-based conversion and lead-source analytics for business review.

## Key Features

- **Single-Operator Authentication:** Provisioned operator login with Argon2id password hashing and `httpOnly` session cookies (no public registration).
- **Operational Dashboard:** Real-time counts for Total, New, Interested, Converted, and Lost leads alongside Pending and Upcoming follow-ups, pipeline distribution, recent activity, and an actionable follow-up queue.
- **Lead Management:** Create, edit, search, filter, sort, archive/restore, and permanently delete leads with automatic duplicate mobile detection and forced-duplicate audit reasons.
- **Follow-Up Lifecycle:** Schedule, edit, complete (with outcome), reschedule (linked `rescheduledFrom`/`rescheduledTo`), and cancel follow-ups across `overdue`, `today`, `upcoming`, `completed`, `cancelled`, and `all` views.
- **Immutable Activity Timeline:** Automatic system audit events (creation, edits, status/priority changes, follow-up actions) plus manual communication logs (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`, `NOTE`).
- **Reports & Analytics:** Daily (`today`), Weekly (`7d`), Monthly (`this_month` / `30d`), and All-time (`all`) reporting with lead generation volume, conversion rates, daily trends, source analysis, and course breakdowns.
- **Workspace Settings:** Light, dark, and system theme preferences plus live backend/database health checks.
- **AI CRM Assistant (`/ai-assistant`):** Conversational assistant powered by Groq (`openai/gpt-oss-120b` default) with real-time SSE streaming, Stop Generating, server-persisted conversation history, 11 read-only CRM tools, rich Markdown/GFM tables & interactive UI blocks, and DB-backed lead cards.
- **AI Communication Assistant:** Personalized WhatsApp and email draft generator inside Lead Details and Follow-ups with tone/language controls and `ai_message_drafts` persistence (never auto-sends or fabricates activity logs).
- **Approval-Gated AI Actions:** AI proposals to schedule follow-ups or update lead status require explicit operator approval within 15 minutes, with atomic single-use execution, lead-state revalidation, and full audit logging.

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Base UI, Lucide Icons, Framer Motion, `react-markdown`, `remark-gfm`, `rehype-sanitize` |
| **Backend** | Node.js, Express 5 (CommonJS), `groq-sdk`, `zod` |
| **Database** | MongoDB (official `mongodb` v7 driver with multi-document transactions; no Mongoose) |
| **Security** | `argon2` (Argon2id), `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, CSRF origin verification |

## Architecture Overview

LeadPilot uses a decoupled client-server architecture:

- **Frontend (`frontend/`):** Next.js App Router client communicating with the Express API via `fetch` (`credentials: "include"`).
- **Backend (`backend/`):** Modular Express 5 REST API (`/api/v1/*`) organized into single-file domain modules (`auth`, `leads`, `followups`, `activities`, `dashboard`, `ai`).
- **Database:** MongoDB replica set (required for multi-document ACID transactions via `runInTransaction`).

See [Architecture Documentation](docs/ARCHITECTURE.md) for diagrams and design details.

## Screenshots

### Operator Login
![Operator Login](docs/screenshots/login.png)

### Operational Dashboard
![Operational Dashboard](docs/screenshots/dashboard.png)

### Leads Directory & Add Lead Modal
![Leads Directory](docs/screenshots/leads-directory.png)
![Add New Lead Modal](docs/screenshots/add-lead-modal.png)

### Lead Detail, Follow-ups & Activity Timeline
![Lead Detail](docs/screenshots/lead-detail.png)

### Reports & Analytics
![Reports & Analytics](docs/screenshots/reports.png)

### Follow-ups Queue & Scheduling (Mobile)
<p align="left">
  <img src="docs/screenshots/followups-mobile.png" alt="Follow-ups Queue (Mobile)" width="360" />
  <img src="docs/screenshots/schedule-followup-mobile.png" alt="Schedule Follow-up Modal (Mobile)" width="360" />
</p>

## Project Structure

```text
leadpilot/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loading & MongoDB connection/indexes
│   │   ├── constants/       # Lead, follow-up, and activity domain enums
│   │   ├── middleware/      # Auth, session cookies, CSRF origin, error handling
│   │   ├── modules/         # Single-file modules (auth, leads, followups, activities, dashboard, ai) + tests
│   │   ├── scripts/         # Operator provisioning & sample lead seeders
│   │   ├── utils/           # HTTP errors, mobile normalization, IST timezone utilities
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # HTTP server entrypoint
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── app/
│   │   ├── (app)/           # Authenticated routes: dashboard, leads, follow-ups, reports, ai-assistant, settings
│   │   ├── login/           # Operator & demo sign-in page
│   │   └── page.tsx         # Public LeadPilot landing page (/)
│   ├── components/          # UI primitives, app shell, landing, AI, lead & follow-up dialogs
│   ├── lib/                 # Typed API clients & timezone formatting
│   ├── public/screenshots/  # Landing page & Open Graph screenshots
│   ├── .env.example
│   └── package.json
├── docs/                    # Project documentation
├── CONTRIBUTING.md
└── .gitignore
```

## Getting Started

### Prerequisites

- **Node.js** (v20+ recommended; Node's built-in `node --test` runner is used for backend tests)
- **MongoDB** running as a **replica set** (e.g., MongoDB Atlas or a local replica set) because lead and follow-up mutations use multi-document transactions.

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment Variables

**Backend (`backend/.env`):** Copy `backend/.env.example` and fill in your values:

```env
NODE_ENV=development
PORT=5001
FRONTEND_URL=http://localhost:3000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<dbname>
SESSION_COOKIE_NAME=leadpilot_session
SESSION_TTL_HOURS=24
APP_TIMEZONE=Asia/Kolkata
OPERATOR_NAME=Institute Operator
OPERATOR_EMAIL=operator@example.com
OPERATOR_PASSWORD=your-strong-password

# Optional — Demo Mode
DEMO_MODE=false
DEMO_OPERATOR_EMAIL=

# Optional — LeadPilot AI (Groq)
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-120b
AI_TEMPERATURE=0.2
AI_MAX_COMPLETION_TOKENS=1024
AI_REASONING_EFFORT=medium
AI_TIMEOUT_MS=20000
AI_MAX_TOOL_ITERATIONS=5
```

> **Note:** Core CRM features remain fully operational if `GROQ_API_KEY` is omitted. AI endpoints return `503` gracefully until configured.

**Frontend (`frontend/.env.local`):** Optional in local development (defaults to `http://localhost:5001` if omitted):

```env
NEXT_PUBLIC_API_URL=http://localhost:5001
```

### 3. Seed Operator & Sample Data

Provision the operator account (required before first login; `OPERATOR_PASSWORD` must be at least 8 characters):

```bash
cd backend
npm run seed:operator
```

Optionally seed sample leads, follow-ups, and activities for development:

```bash
npm run seed:leads
```

### 4. Run the Application

```bash
# Terminal 1 — Backend (http://localhost:5001)
cd backend && npm run dev

# Terminal 2 — Frontend (http://localhost:3000)
cd frontend && npm run dev
```

For production builds:

```bash
# Backend
cd backend && npm start

# Frontend
cd frontend && npm run build && npm start
```

### 5. Run Verification Checks

```bash
# Backend integration tests (run sequentially against MongoDB)
cd backend && node --test --test-concurrency=1 src/modules/*.test.js

# Frontend typecheck & lint
cd frontend && npm run typecheck && npm run lint
```

## Security Overview

- **Password Hashing:** Argon2id (`argon2.argon2id`) via `argon2`.
- **Sessions:** Opaque 32-byte random tokens stored as SHA-256 hashes in MongoDB with a TTL expiration index; delivered in `httpOnly` cookies (`sameSite: "none"; secure: true` in production, `sameSite: "lax"` in development).
- **Rate Limiting:** `POST /api/v1/auth/login` is limited to 10 requests and `POST /api/v1/auth/demo` to 20 requests per 15-minute window per IP.
- **Origin / CSRF Protection:** Non-GET/HEAD/OPTIONS requests with an `Origin` header must match `FRONTEND_URL` (trailing slashes stripped).
- **Demo Mode Guard:** When `DEMO_MODE=true`, permanent lead deletion (`DELETE /api/v1/leads/:id`) returns `403 Forbidden`.
- **Headers & Body Limits:** `helmet` security headers and `100kb` JSON body limit.

See [Authentication & Security](docs/AUTHENTICATION.md) for full details.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Features](docs/FEATURES.md)
- [Database Schema & Indexes](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Authentication & Security](docs/AUTHENTICATION.md)
- [Operator User Guide](docs/USER_GUIDE.md)
- [Contributing Guide](CONTRIBUTING.md)

