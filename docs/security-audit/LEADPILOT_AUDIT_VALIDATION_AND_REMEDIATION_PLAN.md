# LeadPilot — Independent Audit Validation & Remediation Plan

**Date:** 2026-12-31  
**Scope:** Independent source-level validation of [LEADPILOT_SECURITY_ENGINEERING_AUDIT.md](file:///Users/tejveer/Desktop/Projects/LeadPilot-lms/docs/security-audit/LEADPILOT_SECURITY_ENGINEERING_AUDIT.md)  
**Mode:** Strictly read-only (no source edits, no dependency updates, no test/DB execution)

---

## 1. Critical: Test Database Safety Investigation

### How Tests Load the Database Connection
1. `backend/src/config/env.js:1` calls `require('dotenv').config()`, loading `backend/.env` whenever tests run from `backend/`.
2. `backend/src/config/env.js:10` sets `mongodbUri: process.env.MONGODB_URI || ''`.
3. `backend/src/config/db.js:44-45` connects via `new MongoClient(uri)` and `mongoClient.db()` (using the database name embedded in `MONGODB_URI`).
4. **No test isolation exists:** There is no `NODE_ENV=test` check, no `MONGODB_TEST_URI`, and no database-name guard in `db.js` or any test file.

### Which Tests Mutate Records
| Test File | Mutating Operations | Cleanup Mechanism |
|-----------|---------------------|-------------------|
| `activities.test.js` | `createLead`, `updateLead`, `changeLeadStatus`, `createFollowUp`, `completeFollowUp`, `recordManualActivity` | `finally` calls `deleteLead` on `leadAId`, `leadBId` |
| `ai.findings.test.js` | `leads.insertMany` (7 docs), `activities.insertOne`, `persistConversationTurn`, `createActionProposal` | `finally` calls `deleteMany` on `leads`, `activities`, `ai_conversations`, `ai_action_proposals`, `ai_action_audit_records` |
| `ai.security.test.js` | `createLead`, `changeLeadStatus`, `createActionProposal`, `rejectActionProposal`, `approveActionProposal`, `ai_action_proposals.updateOne` | `finally` calls `deleteLead` + `deleteMany` on proposals & audits |
| `ai.test.js` | `createLead`, `saveMessageDraft`, `updateMessageDraft`, `deleteMessageDraft`, `persistConversationTurn`, `appendConversationTurn`, `deleteConversation` | `finally` calls `deleteLead` + `deleteMany` |
| `dashboard.test.js` | `createLead`, `createFollowUp`, `changeLeadStatus` | `finally` calls `deleteLead` on `tempLeadId` |
| `leads.filters.test.js` | **Read-only** (`listLeads`, `getLeadCatalogOptions`) | None needed |

### Previous Test Run Artifact Analysis
From the observed `node --test src/modules/*.test.js` stdout (without querying the DB):
- `activities.test.js`, `ai.findings.test.js`, `ai.security.test.js`, and `ai.test.js` all **passed** and executed their `finally` cleanup blocks.
- `dashboard.test.js` **failed** at line 65 (`sourceSum !== leadsCreated`, `13 !== 14`) **before** line 80 where `tempLeadId` is created, so it did not insert a temporary lead.
- `leads.filters.test.js` is **read-only**; it failed at line 135 (`emptyByDate` for `2099-01-01..2099-01-31` returned `1` instead of `0`) because `ai.findings.test.js` concurrently inserted a test lead with `createdAt: 2099-01-01T08:00:00Z`.
- **Residual risk:** Even though `finally` blocks ran, `ai.test.js` / `activities.test.js` / `ai.security.test.js` could leave records if a process is `SIGKILL`ed, and running tests against the live `MONGODB_URI` is inherently unsafe.

### Proposed Isolated Test Database Architecture
1. **Separate Connection Variable:** Introduce `MONGODB_TEST_URI` (or require `NODE_ENV=test` with a distinct test database name).
2. **Hard Safety Guard:** In a small shared test helper (or `connectDatabase` when `NODE_ENV === 'test'`), **refuse to connect** if:
   - `MONGODB_TEST_URI` is unset (skip integration tests cleanly instead of falling back to `MONGODB_URI`), OR
   - `MONGODB_TEST_URI === MONGODB_URI`, OR
   - the resolved database name does not contain `test` (e.g., `!/_?test$/i.test(db.databaseName)`).
3. **Secondary Safeguard:** Run `node --test --test-concurrency=1 src/modules/*.test.js` in `backend/package.json` `"test"` script so tests against the isolated test DB do not race each other.

---

## 2. Independent Validation of Security Findings

### `SEC-01` — Fail-Open `Origin` Check in `verifyCsrfOrigin`
- **Evidence:** `backend/src/middleware/requireAuth.js:11-39`; `backend/src/app.js:20-27`.
- **Confirmed Behavior:** `verifyCsrfOrigin` only rejects when `origin && origin !== env.frontendUrl`. If `Origin` is absent, it calls `next()`. In production (`NODE_ENV=production`), `getSessionCookieOptions()` sets `sameSite: 'none', secure: true`. Several state-changing `POST` routes require no JSON body (`POST /leads/:id/archive`, `POST /leads/:id/restore`, `POST /auth/logout`, `POST /ai/proposals/:id/approve`, `POST /ai/proposals/:id/reject`, `POST /followups/:id/cancel`).
- **Exploitability Assessment (Revised):** Modern browsers send `Origin` on cross-origin `POST` requests (including `<form method="POST">`), which `verifyCsrfOrigin` *does* block when `Origin` is present. Exploitation therefore requires a context where `Origin` is omitted or stripped (e.g., legacy/privacy-proxied clients or certain non-standard redirect flows), OR `Sec-Fetch-Site: cross-site` without `Origin`.
- **Revised Severity & Confidence:** **Low** (downgraded from Medium due to modern browser `Origin` behavior on `POST`) / **Confirmed**.
- **Recommended Remediation:** In `verifyCsrfOrigin`:
  1. Reject if `req.get('sec-fetch-site') === 'cross-site'`.
  2. If `Origin` is absent on a state-changing request that carries the session cookie, check `Referer` against `env.frontendUrl`; if both `Origin` and `Referer` are absent on a cookie-authenticated browser request, reject with `403` (or require `X-Requested-With` / `Content-Type: application/json` from `frontend/lib/api.ts` and `ai-api.ts`).
- **Regression Tests:** `POST` to `/api/v1/ai/proposals/:id/approve` and `/api/v1/leads/:id/archive` with (a) mismatched `Origin` -> `403`, (b) `Sec-Fetch-Site: cross-site` -> `403`, (c) cookie present + missing `Origin`/`Referer` -> `403`.

### `SEC-02` — Unbounded In-Memory Loading in AI Lost-Lead Queries
- **Evidence:** `backend/src/modules/ai.js:250-356` (`queryLeadsWithLostDateSupport`), `ai.js:1400-1415` (`buildStructuredFindingResponse`).
- **Confirmed Behavior:** `queryLeadsWithLostDateSupport` executes `db.collection('leads').find(baseFilter).sort(...).toArray()` with **no `.limit()`**, then queries `activities` for all `missingIds` with `.toArray()`, filters in JS, and slices to `safeLimit` (max 25).
- **Operational Impact:** Linear memory growth (`O(N)` leads + `LEAD_LOST` activities) per AI call. Not an immediate crash on a small coaching-institute dataset, but a real scalability and memory-exhaustion bottleneck as data grows.
- **Revised Severity & Confidence:** **Medium** / **Confirmed**.
- **Recommended Remediation:** Use a MongoDB aggregation pipeline on `leads`:
  1. `$match` `baseFilter`.
  2. If `dateField === 'lostAt'` and date bounds exist, `$lookup` the latest `LEAD_LOST` activity only for docs where `lostAt == null`, compute `effectiveLostAt` with `$ifNull`, and `$match` the date range in MongoDB.
  3. Use `$facet` to compute `total` (`$count`), `excludedUnknownDateCount` (`$match: { effectiveLostAt: null }` + `$count`), and `leads` (`$sort` + `$limit: safeLimit`).
  This preserves exact `sampleSize`, `excludedUnknownDateCount`, and `LEAD_LOST` fallback semantics in a single bounded DB query.
- **Regression Tests:** Existing `ai.findings.test.js` suite (covers `lostAt` vs `createdAt`, `LEAD_LOST` fallback, archived leads, `unknownDate` exclusion, and `sampleSize`).

### `SEC-03` — `POST /api/v1/ai/test-prompt` Exposed in Production
- **Evidence:** `backend/src/modules/ai.js:2486-2524`. Inspected all routes in `app.js`, `auth.js`, `leads.js`, `followups.js`, `activities.js`, `dashboard.js`, `ai.js` — no other dev-only endpoints exist (`GET /api/v1/ai/health` and `GET /api/v1/health` are status endpoints).
- **Confirmed Behavior:** Mounted unconditionally, though protected by `requireAuth` and `aiRateLimiter` and restricted to `['read']` tools.
- **Revised Severity & Confidence:** **Low** / **Confirmed**.
- **Recommended Remediation:** Guard with `if (env.nodeEnv !== 'production')` (or remove if unused by the frontend — confirmed `frontend/` does not call `/test-prompt`).
- **Regression Tests:** Verify `/api/v1/ai/test-prompt` returns `404` when `env.nodeEnv === 'production'`.

### `SEC-04` — Unbounded `search` Query Length
- **Evidence:** `backend/src/modules/leads.js:487`, `leads.js:1644` (`/duplicates`), `backend/src/modules/followups.js:315`. (`ai.js:567` already caps `search` at 100 chars via Zod).
- **Confirmed Behavior:** `escapeRegex()` prevents ReDoS, but `search` has no max length.
- **Revised Severity & Confidence:** **Low** / **Confirmed**.
- **Recommended Remediation:** Add a small helper in `backend/src/utils/http.js` (e.g., `normalizeSearchQuery(raw, maxLen = 120)`) and reuse it in `leads.js` and `followups.js`.
- **Regression Tests:** Verify >120-char `search` returns `400` (or is rejected cleanly) in `validateListLeadsQuery` and `validateListFollowUpsQuery`.

### `SEC-05` — Single-Operator Enforcement vs Assumption
- **Evidence:** `backend/src/config/db.js:10` (`users.email` unique index), `backend/src/scripts/seed-operator.js:32-50` (upserts by `email`), `backend/src/modules/auth.js` (no registration/user-creation route), `leads.js`/`followups.js`/`activities.js` (no `operatorId` filter).
- **Confirmed Behavior:** Single-operator is enforced at the API surface (no signup route), **not** in the database (`seed-operator.js` can create multiple active users if run with different `OPERATOR_EMAIL`s, and all operators share `leads`/`followups`/`activities`).
- **Revised Severity & Confidence:** **Informational** / **Confirmed**.
- **Recommended Remediation:** No code change required for single-operator mode; document clearly, or if multi-operator is planned, add `operatorId` scoping.

### `SEC-06` — `NODE_ENV` Defaults to `'development'`
- **Evidence:** `backend/src/config/env.js:4`, `requireAuth.js:12`, `errorHandler.js:14`.
- **Confirmed Behavior:** Omitting `NODE_ENV` in production disables `secure` cookies and exposes `err.message` on 5xx errors.
- **Revised Severity & Confidence:** **Low** / **Confirmed**.
- **Recommended Remediation:** Log a startup warning if `NODE_ENV` is unset when `MONGODB_URI` is non-local, or document `NODE_ENV=production` as mandatory in deployment checklists.

---

## 3. Independent Validation of Engineering Findings

### `ENG-01` — Unbounded `archivedLeadIds` `$nin` & `completedFollowUps` Filter
- **Evidence:** `backend/src/modules/dashboard.js:126-171`, `backend/src/modules/followups.js:464-471`.
- **Comparison of Alternatives:**
  - *Option A (Denormalize `leadIsArchived: boolean` on `followups`):* Fastest queries with index `{ status: 1, leadIsArchived: 1, scheduledAt: 1 }`, zero `$lookup` overhead. Consistency risk: requires updating `followups` inside `archiveLead` and `restoreLead` transactions (already transactional!) plus backfilling existing `followups`.
  - *Option B (`$lookup` on `leads` in aggregation):* Zero denormalization/backfill risk, slightly higher query cost on `followups` reads.
- **Product Question:** `dashboard.js:169` (`completedFollowUps`) and `followups.js:469` (`completed`/`cancelled` views) currently **include** follow-ups of archived leads, while `pending`/`overdue`/`dueToday`/`upcoming` exclude them. Confirm whether `completedFollowUps` is intentionally historical (all-time) or should exclude archived leads.

### `ENG-02` — Orphaned AI Records on `deleteLead`
- **Evidence:** `backend/src/modules/leads.js:1580-1595`.
- **Data-Retention Rationale:**
  - `ai_message_drafts`: Tied directly to drafting messages for a specific lead; **delete** in `deleteLead` transaction.
  - `ai_action_audit_records`: Immutable compliance/audit trail; **retain** (never cascade-delete audit logs).
  - `ai_action_proposals`: **Retain** executed/rejected/expired proposals for auditability; optionally mark any `pending` proposals for that `leadId` as `expired` (or `cancelled`) in `deleteLead` (note: `approveActionProposal` already revalidates `getLeadById` and fails `404` if deleted).

### `ENG-03` — Isolated Integration Testing
- **Validated:** Sequential execution (`--test-concurrency=1`) is a secondary safeguard; **primary** fix is `MONGODB_TEST_URI` + DB-name guard (Section 1).

### `ENG-04` — `activities.createdAt` Index & `lastContactedAt`
- **Evidence:** `backend/src/config/db.js:21` only has `{ leadId: 1, createdAt: -1 }`. `dashboard.js:244-248` runs `db.collection('activities').find({}).sort({ createdAt: -1 }).limit(8)`, which cannot use the compound `{ leadId: 1, createdAt: -1 }` prefix for an un-filtered global sort and therefore performs a collection scan (`COLLSCAN`) + in-memory `SORT`. Adding `db.collection('activities').createIndex({ createdAt: -1 })` directly resolves this.
- **`lastContactedAt`:** `leads.js:1396` sets `lastContactedAt` only on `status === 'CONTACTED'`; `activities.js:194` does not update it on manual `CALL`/`WHATSAPP`/`EMAIL`/`MEETING`. Treating this as a **business-rule question** for you to confirm.

---

## 4. Infrastructure & Dependency Reassessment

1. **`trust proxy: 1` (`backend/src/app.js:18`):** Correct if deployed behind exactly 1 reverse proxy (e.g., Render, Railway, Vercel/Nginx). If deployed directly without a proxy, `X-Forwarded-For` can be spoofed to bypass IP-based `loginRateLimiter` and `demoRateLimiter`. *(Requires your confirmation of deployment topology.)*
2. **`DEMO_MODE` (`auth.js:101, 220, 227`, `leads.js:1789`):** Passwordless `POST /api/v1/auth/demo` is intentional when `DEMO_MODE=true`. Only `DELETE /api/v1/leads/:id` is blocked; other mutations and Groq AI calls (`aiRateLimiter`: 50/10m, `aiMessageRateLimiter`: 10/10m per `operatorId`) remain active. Acceptable for a sandboxed demo, risky if `DEMO_MODE=true` is enabled on a real/shared instance.
3. **`minimatch@11.0.11` (`frontend/package-lock.json`):** Pulled in via `@eslint/config-array` / `@ts-morph/common` / `@typescript-eslint/typescript-estree` (`dev: False` flag in lockfile, but build/lint-time tooling, not Next.js browser/server runtime). Safe compatible upgrade: `npm update minimatch` in `frontend/` to `>=11.0.25`.
4. **MongoDB Replica Set (`db.js:90-103`):** `runInTransaction` requires a replica set (Atlas M0+ or `mongod --replSet`); standalone `mongod` will fail on lead/follow-up writes.
5. **AI Rate Limits & Groq Quota:** `aiRateLimiter` (50 req / 10 min) and `aiMessageRateLimiter` (10 req / 10 min) are keyed by `req.operator.id` (cannot be spoofed via IP headers). `aiMaxToolIterations` defaults to 5 and `aiTimeoutMs` to 20s.

---

## 5. Revised Phased Remediation Plan

### Phase 1 — Test Safety & Critical Security Hardening (Mandatory)
1. **Isolated Test DB (`ENG-03`):** Add `MONGODB_TEST_URI` support + DB-name safety guard in test connection helper, and add `"test": "node --test --test-concurrency=1 src/modules/*.test.js"` in `backend/package.json`.
   - *Files:* `backend/package.json`, `backend/.env.example`, test files (or a minimal shared `backend/src/test-helpers/db.js`).
   - *Verification:* `cd backend && MONGODB_TEST_URI=... NODE_ENV=test npm test` -> 25/25 pass; running without `MONGODB_TEST_URI` skips DB tests safely.
2. **CSRF Hardening (`SEC-01`):** Update `verifyCsrfOrigin` in `backend/src/middleware/requireAuth.js` to reject `Sec-Fetch-Site: cross-site` and validate `Referer` when `Origin` is absent on cookie-authenticated state-changing requests.
   - *Files:* `backend/src/middleware/requireAuth.js`, new unit test in `backend/src/modules/auth.test.js` (or `ai.security.test.js`).
   - *Side effects:* Non-browser clients sending a session cookie without `Origin`/`Referer` will get `403` (legitimate frontend `fetch` always sends `Origin`).
3. **Hide Dev Endpoint in Prod (`SEC-03`) & Cap `search` Length (`SEC-04`):** Guard `/test-prompt` with `env.nodeEnv !== 'production'` in `ai.js`; cap `search` at 120 chars via a shared helper in `utils/http.js` used by `leads.js` and `followups.js`.

### Phase 2 — Query Scalability, Integrity & Dependencies (Recommended)
4. **Bounded AI Lost-Lead Aggregation (`SEC-02`):** Refactor `queryLeadsWithLostDateSupport` in `backend/src/modules/ai.js` to use MongoDB aggregation (`$lookup` + `$facet`) instead of unbounded `.toArray()`.
   - *Verification:* `ai.findings.test.js` passes all assertions.
5. **Cleanup Orphaned Drafts & Proposals (`ENG-02`):** Delete `ai_message_drafts` and expire `pending` `ai_action_proposals` inside `deleteLead` (`backend/src/modules/leads.js`), while retaining `ai_action_audit_records`.
6. **Add `activities` Index (`ENG-04`):** Add `db.collection('activities').createIndex({ createdAt: -1 })` in `backend/src/config/db.js`. *(No migration needed; `ensureIndexes` creates it on startup.)*
7. **Upgrade `minimatch` (`SCA`):** Run `npm update minimatch` in `frontend/` and verify `npm audit` + `npm run typecheck` + `npm run build`.

### Phase 3 — Optional Scalability & Product Decisions (Pending Your Confirmation)
8. **Archive Filtering on Follow-Ups (`ENG-01`):** Denormalize `leadIsArchived` on `followups` (with one-time backfill) or use `$lookup`, and align `completedFollowUps` if desired.
9. **`lastContactedAt` Semantics (`ENG-04`):** Update `lastContactedAt` on manual `CALL`/`WHATSAPP`/`EMAIL`/`MEETING` activities if desired.

---

## 6. Approval Checklist (Decisions Needed Before Implementation)

Please confirm:
1. **Phases to implement:** Approve Phase 1 only, Phase 1 + Phase 2, or specific items?
2. **Test DB URI:** Confirm you will provide a dedicated `MONGODB_TEST_URI` (e.g., `leadpilot_test`) in `backend/.env` for running tests safely.
3. **Deployment topology (`trust proxy`):** Is the backend deployed behind a single reverse proxy (Render/Railway/Nginx), or directly exposed?
4. **Product rules:**
   - Should `completedFollowUps` on the dashboard include or exclude archived leads?
   - Should logging a manual `CALL`/`WHATSAPP`/`EMAIL`/`MEETING` activity update `lead.lastContactedAt`?
   - Is `DEMO_MODE` only used on disposable demo deployments?
