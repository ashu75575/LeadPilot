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

2. Start the frontend development server:

   ```bash
   cd frontend && npm run dev
   ```

## Verification Before Opening a Pull Request

Run checks in `frontend/`:

```bash
cd frontend
npm run lint
npm run build
```

## Security & Privacy

- Never commit `.env` files, database URIs, JWT secrets, or real student data.
- Keep all API inputs validated at the route/controller boundary and avoid exposing internal stack traces in production responses.
