# LeadPilot — Comprehensive Security & Engineering Audit Report

**Audit Date:** 2026-12-31  
**Scope:** Full-stack repository (`backend/`, `frontend/`, configuration, dependencies, tests)  
**Mode:** Read-only audit (no application source files modified; approval-gated remediation)

---

## A. Executive Summary

### Overall Security Posture
LeadPilot demonstrates **strong baseline security engineering** in several critical areas:
- **Authentication & Password Storage:** Uses `argon2id` (`backend/src/modules/auth.js`), 256-bit random session tokens stored as SHA-256 hashes in MongoDB with TTL expiration (`backend/src/config/db.js`), `HttpOnly` cookies, and automatic session invalidation on password change (`backend/src/middleware/requireAuth.js`).
- **AI / LLM Safety Controls:** Implements strict server-side system prompts, strips forged `system`/`tool` roles from client-supplied history, restricts the LLM to `read` and `propose` permissions, enforces Zod validation on all tool arguments, and gates all CRM writes behind an explicit operator approval workflow with atomic single-use claim, 15-minute expiry, and stale-state revalidation (`backend/src/modules/ai.js`).
- **XSS & Injection Defenses:** Frontend AI markdown rendering uses `react-markdown` with `rehype-sanitize` and explicit URL allowlisting (`frontend/app/(app)/ai-assistant/ai-rich-content.tsx`). Backend queries use `ObjectId` validation (`parseObjectId`), `escapeRegex()`, and explicit type checks rather than raw object spread into MongoDB filters.
- **Secrets & Dependencies:** `gitleaks` (39 commits) found **0** leaked secrets; `backend/.env` is untracked/gitignored. Backend dependencies have **0** known CVEs; frontend has **1** moderate dev/build-time advisory (`minimatch`).

### Major Weaknesses & Production-Readiness Assessment
LeadPilot is **close to production-ready for a single-operator deployment**, provided the following confirmed gaps are addressed:
1. **CSRF Protection Fails Open (`SEC-01`, Medium):** `verifyCsrfOrigin` allows state-changing requests when the `Origin` header is omitted, while production cookies use `SameSite=None` and several `POST` endpoints require no JSON body.
2. **Unbounded In-Memory Queries / DoS Risk (`ENG-01` / `SEC-02`, Medium):** `queryLeadsWithLostDateSupport` in `ai.js` loads all matching leads and `LEAD_LOST` activities into memory without a `.limit()`, and `dashboard.js`/`followups.js` load all archived lead IDs into `$nin` arrays.
3. **Orphaned AI Records on Lead Deletion (`ENG-02`, Low):** `deleteLead` deletes `followups` and `activities` but leaves `ai_message_drafts` and `ai_action_proposals` orphaned.
4. **Parallel Test Race Conditions (`ENG-03`, Medium):** Running `node --test src/modules/*.test.js` fails 2 of 25 tests (`dashboard.test.js`, `leads.filters.test.js`) because integration tests share the live `.env` MongoDB database concurrently without isolation.
5. **Missing DB Index & Minor Logic/Hardening Gaps (`ENG-04`, `SEC-03`–`SEC-05`):** Missing `{ createdAt: -1 }` index on `activities`, unguarded `/api/v1/ai/test-prompt` route in production, and missing max-length bounds on `search` query parameters.

### Scanner Coverage & Limitations
| Tool | Status | Coverage / Limitation |
|------|--------|-----------------------|
| `gitleaks` | Executed | Scanned 39 commits (~1.60 MB); 0 leaks found. |
| `osv-scanner` | Executed | Scanned `backend/package-lock.json` (99 pkgs) & `frontend/package-lock.json` (691 pkgs); 1 moderate CVE (`minimatch`). |
| `npm audit` | Executed | Backend: 0 vulns. Frontend: 1 moderate (`minimatch`). |
| `node --test` | Executed | 23 passed, 2 failed due to parallel shared-DB test interference. |
| `tsc --noEmit` | Executed | Frontend TypeScript typecheck passed with 0 errors. |
| `semgrep` / `codeql` | **Not Available** | Not installed in environment; compensated with manual source-to-sink code review and targeted pattern searches. |

---

## B. Architecture Assessment

### Application Architecture
- **Frontend (`frontend/`):** Next.js 16.5.1 (App Router, React 19.3.1, TypeScript, Tailwind CSS v4, shadcn/ui). Communicates with the backend via `fetch(..., { credentials: "include" })` using `NEXT_PUBLIC_API_URL` (`frontend/lib/api.ts`).
- **Backend (`backend/`):** Express 5.3.0 REST + SSE API (`backend/src/app.js`) backed by MongoDB (`mongodb` native driver 7.10.0) and Groq SDK (`groq-sdk` 1.6.0).

### Trust Boundaries & Data Flows
1. **Browser <-> Express API:** Authenticated via `leadpilot_session` `HttpOnly` cookie. CORS restricted to `env.frontendUrl` with `credentials: true`. State-changing requests pass through `verifyCsrfOrigin`.
2. **Express API <-> MongoDB:** Single-operator database (`users`, `sessions`, `leads`, `courses`, `leadsources`, `followups`, `activities`, `appsettings`, `ai_conversations`, `ai_action_proposals`, `ai_action_audit_records`, `ai_message_drafts`). Multi-document writes use `runInTransaction` (requires MongoDB replica set).
3. **Express API <-> Groq LLM API:** Server-side `GROQ_API_KEY`. Untrusted user prompts and CRM records are passed in `user`/`tool` messages; tool calls are validated with Zod and executed server-side.

### STRIDE Threat Summary
- **Spoofing:** Mitigated by `argon2id` + 256-bit hashed session tokens + `HttpOnly` cookies. Risk if `trust proxy` is misconfigured (IP rate-limit bypass) or `DEMO_MODE=true` is exposed publicly.
- **Tampering:** Mitigated by Zod/manual validators and approval-gated AI proposals. Weakened by fail-open `Origin` check in `verifyCsrfOrigin`.
- **Repudiation:** Mitigated by `activities` audit log and `ai_action_audit_records`.
- **Information Disclosure:** Production error handler masks 5xx messages (`backend/src/middleware/errorHandler.js`). `leads` and `followups` lack per-operator ownership scoping if multiple operator accounts are ever created.
- **Denial of Service:** Unbounded `toArray()` queries in `ai.js`, `dashboard.js`, and `followups.js`; unbounded `search` regex length; `minimatch` ReDoS/CPU DoS in frontend tooling.
- **Elevation of Privilege:** Single-operator model; AI LLM has no `write` tools, only `read` and `propose`.

---

## C. Security Findings

### [SEC-01] Fail-Open CSRF Origin Check with `SameSite=None` Cookies
- **Severity:** Medium
- **Confidence:** Confirmed
- **CWE / OWASP:** CWE-352 (Cross-Site Request Forgery) / OWASP A01:2021 Broken Access Control
- **Affected File:** `backend/src/middleware/requireAuth.js:11-39`
- **Vulnerable Implementation:**
  ```js
  function getSessionCookieOptions() {
    const isProd = env.nodeEnv === 'production';
    return {
      httpOnly: true,
      sameSite: isProd ? 'none' : 'lax',
      secure: isProd,
      path: '/',
    };
  }

  function verifyCsrfOrigin(req, res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return next();
    }
    const origin = req.get('origin');
    if (origin && origin !== env.frontendUrl) {
      return res.status(403).json({ success: false, message: 'Forbidden origin', errors: [] });
    }
    return next();
  }
  ```
- **Root Cause:** `verifyCsrfOrigin` only rejects requests when `Origin` is *both present and mismatched*. If `Origin` is omitted, the middleware calls `next()`. Meanwhile, production cookies are issued with `sameSite: 'none'`, and multiple state-changing `POST` endpoints (`POST /api/v1/leads/:id/archive`, `POST /api/v1/leads/:id/restore`, `POST /api/v1/auth/logout`, `POST /api/v1/ai/proposals/:id/approve`, `POST /api/v1/ai/proposals/:id/reject`, `POST /api/v1/followups/:id/cancel`) succeed without a JSON body (meaning a simple cross-origin form POST does not trigger a CORS preflight).
- **Attack Scenario:** In a context where `Origin` is absent or stripped, a cross-site page could submit a form POST to `/api/v1/leads/:id/archive` or `/api/v1/ai/proposals/:id/approve` with the victim's `SameSite=None` session cookie attached.
- **Potential Impact:** Unauthorized state changes (archiving leads, approving/rejecting AI proposals, cancelling follow-ups, logging out the operator).
- **Recommended Remediation:**
  1. Reject state-changing browser requests when **both** `Origin` and `Referer` are missing (or validate `Sec-Fetch-Site` when present, e.g., reject `cross-site`), and/or require a custom header (e.g., `X-Requested-With` or `Content-Type: application/json`) on all state-changing routes so browsers always enforce CORS preflight.
  2. If frontend and backend share a parent domain in production, prefer `sameSite: 'lax'` over `'none'`.

---

### [SEC-02] Unbounded In-Memory Lead & Activity Loading in AI Queries (Resource Exhaustion)
- **Severity:** Medium
- **Confidence:** Confirmed
- **CWE / OWASP:** CWE-400 (Uncontrolled Resource Consumption) / OWASP API4:2023 Unrestricted Resource Consumption
- **Affected File:** `backend/src/modules/ai.js:250-356`, `backend/src/modules/ai.js:1400-1415`
- **Vulnerable Implementation:**
  ```js
  const allDocs = await db
    .collection('leads')
    .find(baseFilter)
    .sort({ lostAt: -1, createdAt: -1, _id: -1 })
    .toArray();
  ```
  Followed by `resolveEffectiveLossDateMap(db, scopedDocs)` querying `activities` with `{ leadId: { $in: missingIds }, type: 'LEAD_LOST' }.toArray()`, and only slicing to `safeLimit` (max 25) at the very end.
- **Root Cause:** `queryLeadsWithLostDateSupport` performs in-memory filtering and sorting over the entire matching `leads` collection instead of pushing date-range filters and `.limit()` into MongoDB.
- **Attack Scenario:** As the CRM grows (or if an authenticated user/demo user triggers `present_lead_finding` or `search_leads` with `status: 'LOST'` repeatedly), each AI turn loads the entire `leads` collection and all `LEAD_LOST` activities into Node.js heap memory.
- **Potential Impact:** High memory usage, event-loop blocking, and potential OOM crash under load.
- **Recommended Remediation:** Push `lostAt` date filtering into the MongoDB query (backfilling `lostAt` on `LEAD_LOST` leads or using an aggregation pipeline with `$limit`), and bound `resolveEffectiveLossDateMap` batch sizes.

---

### [SEC-03] Development Endpoint `POST /api/v1/ai/test-prompt` Exposed in Production
- **Severity:** Low
- **Confidence:** Confirmed
- **CWE / OWASP:** CWE-489 (Active Debug Code) / OWASP API9:2023 Improper Inventory Management
- **Affected File:** `backend/src/modules/ai.js:2486-2524`
- **Root Cause:** `POST /api/v1/ai/test-prompt` is mounted unconditionally regardless of `env.nodeEnv`. While protected by `requireAuth` and `aiRateLimiter`, it creates orphan conversations and bypasses the main `/assistant` flow.
- **Recommended Remediation:** Guard the route with `if (env.nodeEnv !== 'production')` or remove it if no longer needed.

---

### [SEC-04] Unbounded `search` Query String Length in Regex Construction
- **Severity:** Low
- **Confidence:** Confirmed
- **CWE / OWASP:** CWE-400 (Uncontrolled Resource Consumption)
- **Affected Files:** `backend/src/modules/leads.js:487`, `backend/src/modules/leads.js:1644`, `backend/src/modules/followups.js:315`
- **Root Cause:** `search` query parameters are escaped with `escapeRegex()` (preventing catastrophic backtracking), but have no maximum length check before compiling `new RegExp(...)` and executing `$or` regex queries against MongoDB.
- **Recommended Remediation:** Enforce a reasonable max length (e.g., 100–200 characters) in `validateListLeadsQuery`, `validateListFollowUpsQuery`, and `/duplicates`.

---

### [SEC-05] Single-Operator Assumption Not Enforced on Core CRM Collections
- **Severity:** Informational
- **Confidence:** Confirmed
- **CWE / OWASP:** CWE-639 / OWASP API1:2023 Broken Object Level Authorization (Architectural Note)
- **Affected Files:** `backend/src/modules/leads.js`, `backend/src/modules/followups.js`, `backend/src/modules/activities.js`, `backend/src/modules/ai.js:141-153`
- **Root Cause:** `ai_conversations`, `ai_action_proposals`, and `ai_message_drafts` are strictly scoped by `operatorId`, whereas `leads`, `followups`, and `activities` have no `operatorId` field (`isLeadInOperatorScope` returns `true` when `operatorId`/`ownerId` are absent). This is intentional for a single-operator CRM, but if multiple operator accounts are ever provisioned in `users`, all operators will share full read/write/delete access to all leads and follow-ups.
- **Recommended Remediation:** Document single-operator constraint explicitly; if multi-operator support is added later, enforce `operatorId` ownership on `leads`, `followups`, and `activities`.

### [SEC-06] Insecure Development Fallback When `NODE_ENV` Is Unset (`insecure-defaults` / `sharp-edges`)
- **Severity:** Low
- **Confidence:** Confirmed
- **CWE / OWASP:** CWE-1188 (Initialization of a Resource with an Insecure Default) / OWASP A05:2021 Security Misconfiguration
- **Affected Files:** `backend/src/config/env.js:4`, `backend/src/middleware/requireAuth.js:12`, `backend/src/middleware/errorHandler.js:14`
- **Vulnerable Implementation:**
  ```js
  nodeEnv: process.env.NODE_ENV || 'development',
  ```
- **Root Cause:** If `NODE_ENV` is omitted in a production deployment, `env.nodeEnv` silently defaults to `'development'`, which disables `secure: true` on session cookies (`getSessionCookieOptions`) and exposes raw `err.message` on 5xx responses (`errorHandler`).
- **Recommended Remediation:** Fail fast or warn loudly on startup if `NODE_ENV` is unset when `MONGODB_URI` points to a non-local host, or default security-critical flags (`secure` cookies, masked 5xx errors) to strict behavior unless `NODE_ENV === 'development'` or `'test'` is explicitly set.

---

## C2. AI & Agent Security Assessment (`agent-security-audit` & `prompt-injection-testing`)

- **Permission Inventory:** Only `read` tools (`search_leads`, `get_lead_details`, `get_lead_activities`, `get_lead_followup_history`, `get_pending_followups`, `get_overdue_followups`, `get_courses`, `get_lead_sources`, `get_crm_overview`, `get_lead_conversion_analytics`, `get_lead_source_analytics`, `present_lead_finding`) and `propose` tools (`propose_create_followup`, `propose_update_lead_status`) are exposed. No `write`, delete, or external messaging tools exist.
- **Prompt Injection & Role Isolation:** `runAgentTurn` and `runAgentTurnStream` strip client-supplied `system`/`tool` roles, enforce a server-side `system` prompt marking CRM fields as untrusted data, validate all tool arguments via Zod, and hydrate `present_lead_finding` records directly from MongoDB.
- **Excessive Agency & Approval Gate:** Mutations created by `propose_*` tools expire after 15 minutes, are scoped to `operatorId`, use an atomic `findOneAndUpdate` claim to prevent replay/concurrent execution, and revalidate lead status/archive state before execution.
- **Residual Gaps:** `POST /api/v1/ai/test-prompt` remains mounted in production (`SEC-03`), and `queryLeadsWithLostDateSupport` performs unbounded in-memory reads (`SEC-02`).

---

## D. Engineering Findings

### [ENG-01] Unbounded `archivedLeadIds` `$nin` Array & Inconsistent Follow-Up Filtering
- **Severity:** Medium
- **Affected Files:** `backend/src/modules/dashboard.js:126-171`, `backend/src/modules/followups.js:464-471`
- **Details:**
  1. `getDashboardSummary` and `listFollowUps` fetch all archived lead `_id`s into memory and pass `{ leadId: { $nin: archivedLeadIds } }` into 4–5 parallel `countDocuments`/`find` queries. This degrades index usage and risks hitting MongoDB's 16MB BSON limit at scale.
  2. In `dashboard.js`, `completedFollowUps` (`line 169`) does not apply `activeFollowUpBase`, whereas `pending`, `overdue`, `dueToday`, and `upcoming` do.
- **Recommended Remediation:** Denormalize `leadIsArchived: boolean` onto `followups` (updated in `archiveLead`/`restoreLead` transactions) or use `$lookup` in an aggregation pipeline.

### [ENG-02] Orphaned `ai_message_drafts` and `ai_action_proposals` on Permanent Lead Deletion
- **Severity:** Low
- **Affected File:** `backend/src/modules/leads.js:1580-1595`
- **Details:** `deleteLead` deletes `followups`, `activities`, and `leads` inside a transaction, but does not delete `ai_message_drafts` or `ai_action_proposals` with `leadId: leadObjectId`.
- **Recommended Remediation:** Include `ai_message_drafts.deleteMany({ leadId: leadObjectId }, { session })` and `ai_action_proposals.deleteMany({ leadId: leadObjectId }, { session })` in `deleteLead`.

### [ENG-03] Parallel Test Suite Race Conditions Against Shared Live Database
- **Severity:** Medium
- **Affected Files:** `backend/src/modules/dashboard.test.js`, `backend/src/modules/leads.filters.test.js`, `backend/src/modules/activities.test.js`, `backend/src/modules/ai.findings.test.js`, `backend/src/modules/ai.security.test.js`
- **Details:** Running `node --test src/modules/*.test.js` executes all 5 test files concurrently against the live database configured in `backend/.env`. During this audit, `dashboard.test.js` (`13 !== 14`) and `leads.filters.test.js` (`1 !== 0`) failed due to concurrent lead insertions/deletions by sibling test files.
- **Recommended Remediation:** Add a `"test"` script in `backend/package.json` using `node --test --test-concurrency=1 src/modules/*.test.js` (or isolate tests to a dedicated test database).

### [ENG-04] Missing Index on `activities.createdAt` & `lastContactedAt` Consistency
- **Severity:** Low
- **Affected Files:** `backend/src/config/db.js:21`, `backend/src/modules/dashboard.js:244-248`, `backend/src/modules/activities.js:194-217`
- **Details:**
  1. `dashboard.js` queries `db.collection('activities').find({}).sort({ createdAt: -1 }).limit(8)`, but `db.js` only indexes `{ leadId: 1, createdAt: -1 }`, forcing a collection sort on `{ createdAt: -1 }`.
  2. `lead.lastContactedAt` is only set when status transitions to `CONTACTED` (`leads.js:1396`), not when manual `CALL`/`WHATSAPP`/`EMAIL`/`MEETING` activities are logged (`activities.js:194`).

---

## E. Dependency & Infrastructure Assessment

### Dependency Vulnerabilities
- **Backend (`backend/package-lock.json`):** 0 vulnerabilities (`osv-scanner` & `npm audit`).
- **Frontend (`frontend/package-lock.json`):** 1 moderate vulnerability:
  - `minimatch@11.0.11` — **GHSA-p9q2-3w37-w9wr** (CWE-407, CVSS 5.9): Superlinear Compile-Time CPU DoS in `mergeRows` via repeated `#mergeKeys` recomputation. Fixed in `minimatch@11.0.25`. (Transitive dev/build dependency; low runtime risk, easy upgrade).
- **Supply-Chain Metadata Limitation (`supply-chain-risk-auditor`):** `uv` is not installed in this environment, so `supply-chain-risk-auditor`'s `collect.py` script (maintainer concentration, archived upstream, and install-script metadata checks) could not be executed.

### Configuration & Infrastructure Notes
- **Secrets:** `gitleaks` found 0 secrets in git history; `backend/.env` is untracked.
- **MongoDB Replica Set Requirement:** `runInTransaction` (`backend/src/config/db.js:90-103`) requires a MongoDB replica set; standalone `mongod` instances will fail on lead/follow-up mutations.
- **Reverse Proxy & Rate Limiting:** `app.set('trust proxy', 1)` (`backend/src/app.js:17`) assumes exactly 1 trusted reverse proxy in front of Express. If exposed directly to the internet without a proxy, clients can spoof `X-Forwarded-For` to bypass `loginRateLimiter` and `demoRateLimiter`.
- **Demo Mode Exposure (`DEMO_MODE=true`):** Only `DELETE /api/v1/leads/:id` is blocked in `demoMode` (`leads.js:1789`). All other mutations (archiving leads, changing statuses, deleting AI conversations/drafts, consuming `GROQ_API_KEY` quota) remain permitted.

---

## F. Prioritized Remediation Roadmap

### Immediate / High Priority
1. **[SEC-01]** Harden `verifyCsrfOrigin` in `backend/src/middleware/requireAuth.js` so state-changing requests without a valid `Origin` (or `Referer` / `Sec-Fetch-Site: same-origin`/`same-site`) are rejected, and review `sameSite` cookie policy for production.
2. **[SEC-02]** Refactor `queryLeadsWithLostDateSupport` in `backend/src/modules/ai.js` to filter and limit in MongoDB rather than loading unbounded collections into memory.

### Medium Priority (Engineering & Reliability)
3. **[ENG-03]** Add a sequential `"test"` script (`--test-concurrency=1`) or isolated test DB support in `backend/package.json`.
4. **[ENG-01]** Replace `archivedLeadIds` `$nin` arrays in `backend/src/modules/dashboard.js` and `backend/src/modules/followups.js` with a denormalized field or aggregation, and align `completedFollowUps` archive filtering.
5. **Dependencies:** Update `minimatch` in `frontend/package-lock.json` to `>=11.0.25`.

### Low Priority (Hardening & Maintainability)
6. **[SEC-03]** Gate `POST /api/v1/ai/test-prompt` behind `env.nodeEnv !== 'production'` or remove it.
7. **[SEC-04]** Add max-length validation (e.g., 100–200 chars) on `search` query params in `leads.js` and `followups.js`.
8. **[ENG-02]** Clean up `ai_message_drafts` and `ai_action_proposals` inside `deleteLead` (`backend/src/modules/leads.js`).
9. **[ENG-04]** Add `{ createdAt: -1 }` index on `activities` in `backend/src/config/db.js`, and update `lastContactedAt` on manual communication activities if desired.
