# Contributing to LeadPilot

Thank you for your interest in contributing to LeadPilot.

## Prerequisites

- Node.js `>=20.0.0`
- MongoDB (Atlas or local instance)

## Local Setup

1. Install dependencies in both `frontend/` and `backend/`:

   ```bash
   cd frontend && npm install
   cd ../backend && npm install
   ```

2. Copy environment examples if needed (`backend/.env.example` → `backend/.env`, `frontend/.env.example` → `frontend/.env.local`) and seed the operator account in `backend/`:

   ```bash
   cd backend && npm run seed:operator
   ```

3. Start the backend and frontend development servers:

   ```bash
   # Terminal 1 — Backend (http://localhost:5001)
   cd backend && npm run dev

   # Terminal 2 — Frontend (http://localhost:3000)
   cd frontend && npm run dev
   ```

## Verification Before Opening a Pull Request

Run checks in `frontend/` and `backend/`:

```bash
cd frontend
npm run typecheck
npm run lint
npm run build

cd ../backend
node --test --test-concurrency=1 src/modules/*.test.js
```

## Security & Privacy

- Never commit `.env` files, database URIs, JWT secrets, or real student data.
- Keep all API inputs validated at the route/controller boundary and avoid exposing internal stack traces in production responses.
