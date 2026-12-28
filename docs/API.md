# API Reference

Base URL: `/api/v1`

All protected endpoints require a valid operator session cookie (`leadpilot_session` by default, set by `POST /api/v1/auth/login`). Mutating requests (`POST`, `PATCH`, `DELETE`) with an `Origin` header must match the configured frontend origin.

## Response Envelope

### Success

```json
{
  "success": true,
  "message": "Descriptive success message",
  "data": {}
}
```

### Error

```json
{
  "success": false,
  "message": "Error summary",
  "errors": [
    {
      "field": "fieldName",
      "message": "Detailed validation message"
    }
  ]
}
```

Common HTTP error codes: `400` (validation/invalid ObjectId), `401` (unauthenticated/expired session), `403` (forbidden origin), `404` (resource or route not found), `409` (state conflict or unconfirmed duplicate), `429` (login rate limit exceeded), `500`/`503` (server/database error).

---

## Health

### `GET /`

Returns basic API running metadata (unauthenticated).

### `GET /api/v1/health`

Returns service health, uptime, and database status (unauthenticated).

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "ok",
    "timestamp": "2026-12-10T18:30:00.000Z",
    "uptimeSeconds": 12.34,
    "database": {
      "status": "connected"
    }
  }
}
```

---

## Authentication (`/api/v1/auth`)

### `POST /api/v1/auth/login`

Authenticates the operator and sets an `httpOnly` session cookie. Rate-limited to 10 requests per 15 minutes per IP.

**Request Body**

```json
{
  "email": "operator@example.com",
  "password": "your-password"
}
```

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Signed in successfully",
  "data": {
    "operator": {
      "id": "6b1843f1187f1e490d691ead",
      "name": "Institute Operator",
      "email": "operator@example.com"
    }
  }
}
```

**Errors:** `400` (invalid email or missing/long password), `401` (`Invalid email or password`), `429` (too many login attempts).

### `GET /api/v1/auth/demo-status`

Unauthenticated. Returns whether demo sign-in is enabled on the deployment (`DEMO_MODE=true` and `DEMO_OPERATOR_EMAIL` configured).

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Demo status",
  "data": {
    "demoMode": true
  }
}
```

### `POST /api/v1/auth/demo`

Creates an operator session for `DEMO_OPERATOR_EMAIL` and sets an `httpOnly` session cookie. Rate-limited to 20 requests per 15 minutes per IP.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Signed in to demo workspace",
  "data": {
    "operator": {
      "id": "6b1843f1187f1e490d691ead",
      "name": "Institute Operator",
      "email": "demo@example.com"
    }
  }
}
```

**Errors:** `403` (demo mode disabled), `404` (demo operator account not provisioned), `429` (too many demo login attempts).

### `POST /api/v1/auth/logout`

Deletes the current session from MongoDB (if present) and clears the session cookie.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Signed out successfully",
  "data": null
}
```

### `GET /api/v1/auth/me`

Requires authentication. Returns the currently signed-in operator.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Authenticated operator",
  "data": {
    "operator": {
      "id": "6b1843f1187f1e490d691ead",
      "name": "Institute Operator",
      "email": "operator@example.com"
    }
  }
}
```

---

## Dashboard & Reports (`/api/v1/dashboard`)

All endpoints require authentication.

### `GET /api/v1/dashboard`

Returns lifetime operational metrics, follow-up queue counts, `attentionQueue`, `recentActivities`, and period-bounded analytics (`periodSummary`).

**Query Parameters**

| Parameter | Values | Default |
| --- | --- | --- |
| `period` | `today` \| `7d` \| `30d` \| `this_month` \| `all` | `30d` |

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Dashboard summary fetched",
  "data": {
    "timezone": "Asia/Kolkata",
    "period": {
      "key": "7d",
      "label": "Last 7 days",
      "fromDate": "2026-12-04",
      "toDate": "2026-12-10"
    },
    "lifetime": {
      "totalActive": 20,
      "totalArchived": 1,
      "byStatus": {
        "NEW": 4,
        "CONTACTED": 3,
        "INTERESTED": 5,
        "FOLLOW_UP": 3,
        "CONVERTED": 3,
        "LOST": 2
      },
      "conversion": {
        "convertedCount": 3,
        "lostCount": 2,
        "openCount": 15,
        "conversionRate": 15,
        "lossRate": 10,
        "decidedConversionRate": 60
      }
    },
    "followUps": {
      "pending": 6,
      "overdue": 1,
      "dueToday": 2,
      "upcoming": 3,
      "completed": 4,
      "attentionQueue": []
    },
    "periodSummary": {
      "leadsCreated": 8,
      "admissions": 2,
      "sourceBreakdown": [],
      "courseBreakdown": [],
      "dailyTrend": []
    },
    "recentActivities": []
  }
}
```

**Errors:** `400` (invalid `period`), `401` (unauthenticated).

---

## Leads (`/api/v1/leads`)

All endpoints require authentication.

### `GET /api/v1/leads/options`

Returns active courses and lead sources (auto-seeding default catalog entries if collections are empty).

### `GET /api/v1/leads/duplicates`

Checks for existing leads matching a normalized mobile number across active and archived leads.

**Query Parameters:** `mobile` (string), `excludeId` (optional `ObjectId` string).

### `GET /api/v1/leads`

Returns paginated, filtered leads along with each lead's `nextFollowUp`.

**Query Parameters**

| Parameter | Values / Format | Default |
| --- | --- | --- |
| `search` | Matches student name, mobile, normalized mobile, or email | `""` |
| `status` | `NEW` \| `CONTACTED` \| `INTERESTED` \| `FOLLOW_UP` \| `CONVERTED` \| `LOST` | — |
| `priority` | `LOW` \| `MEDIUM` \| `HIGH` | — |
| `learningMode` | `ONLINE` \| `OFFLINE` \| `HYBRID` | — |
| `courseId` | Valid `ObjectId` | — |
| `sourceId` | Valid `ObjectId` | — |
| `archived` | `active` \| `archived` \| `all` (`includeArchived=true` maps to `all`) | `active` |
| `eligibleOnly` | `true` \| `false` (excludes archived, `CONVERTED`, and `LOST`) | `false` |
| `createdFrom` | `YYYY-MM-DD` (business timezone) | — |
| `createdTo` | `YYYY-MM-DD` (must be >= `createdFrom`) | — |
| `sort` | `createdAt_desc` \| `createdAt_asc` \| `updatedAt_desc` \| `name_asc` | `createdAt_desc` |
| `page` | Integer >= 1 | `1` |
| `limit` | Integer 1–100 | `20` |

### `POST /api/v1/leads`

Creates a lead (`NEW` status, `MEDIUM` default priority) and logs `LEAD_CREATED` transactionally.

**Required Body Fields:** `fullName`, `mobile` (10–15 digits after normalization), `courseId`, `sourceId`.  
**Optional Body Fields:** `alternateMobile`, `email`, `location`, `educationLevel`, `guardianName`, `guardianMobile`, `learningMode`, `preferredBatch`, `expectedBudget`, `remarks`, `priority`, `confirmDuplicate` (`boolean`), `duplicateReason` (required if `confirmDuplicate: true`).

**Responses:** `201 Created` (`{ lead }`), `400` (validation error), `409` (duplicate mobile found without `confirmDuplicate: true`).

### `GET /api/v1/leads/:id`

Returns a single lead by ID with `nextFollowUp`. Returns `400` on invalid ID or `404` if not found.

### `PATCH /api/v1/leads/:id`

Updates editable lead fields and `priority`, logging `LEAD_UPDATED` or `LEAD_PRIORITY_CHANGED` transactionally. Rejects direct `status` updates (`400`) and archived leads (`409`).

### `PATCH /api/v1/leads/:id/status`

Transitions lead status transactionally.

- To `CONVERTED`: requires `admissionDate` (valid date) and `enrolledCourseName`; optional `finalFee`. Automatically cancels pending follow-ups.
- To `LOST`: requires `lossReason`; optional `lossRemarks`. Automatically cancels pending follow-ups.
- From `CONVERTED` or `LOST` to any other status: requires `reopenReason` and clears prior `admission`/`loss` snapshots.
- Same-status transitions return `409`; archived leads return `409`.

### `POST /api/v1/leads/:id/archive`

Soft-archives a lead (`isArchived: true`) and logs `LEAD_ARCHIVED`. Returns `409` if already archived.

### `POST /api/v1/leads/:id/restore`

Restores an archived lead (`isArchived: false`) and logs `LEAD_RESTORED`. Returns `409` if not archived.

### `DELETE /api/v1/leads/:id`

Permanently deletes a lead and all associated `followups` and `activities` inside a transaction. Returns `403 Forbidden` when `DEMO_MODE=true` (`Permanent lead deletion is disabled in demo mode.`).

---

## Follow-Ups (`/api/v1/followups`)

All endpoints require authentication. `OVERDUE` is derived (`status === 'PENDING' && scheduledAt < now`) and never stored in MongoDB.

### `GET /api/v1/followups`

**Query Parameters**

| Parameter | Values / Format | Default |
| --- | --- | --- |
| `view` | `overdue` \| `today` \| `upcoming` \| `completed` \| `cancelled` \| `all` | `today` |
| `method` | `CALL` \| `WHATSAPP` \| `EMAIL` \| `MEETING` | — |
| `leadId` | Valid `ObjectId` | — |
| `search` | Matches student name or mobile | `""` |
| `sort` | `scheduledAt_asc` \| `scheduledAt_desc` \| `updatedAt_desc` | View-dependent |
| `page` | Integer >= 1 | `1` |
| `limit` | Integer 1–100 | `20` |

Returns `items`, `pagination`, `counts` (`overdue`, `today`, `upcoming`, `completed`, `cancelled`), and `timezone`.

### `GET /api/v1/followups/:id`

Returns a single follow-up (`400` invalid ID, `404` not found).

### `POST /api/v1/followups`

Schedules a follow-up (`leadId`, `scheduledAt`, `communicationMethod`, `purpose`) and logs `FOLLOW_UP_SCHEDULED`. Rejects archived, `CONVERTED`, or `LOST` leads (`409`).

### `PATCH /api/v1/followups/:id`

Updates `scheduledAt`, `communicationMethod`, and/or `purpose` on a `PENDING` follow-up and logs `FOLLOW_UP_UPDATED`. Returns `409` if not `PENDING` or if the lead is archived/terminal.

### `POST /api/v1/followups/:id/complete`

Marks a `PENDING` follow-up `COMPLETED` (`outcome` required, optional `completionRemarks`) and logs `FOLLOW_UP_COMPLETED`.

### `POST /api/v1/followups/:id/reschedule`

Reschedules a `PENDING` follow-up (`scheduledAt` required, optional `communicationMethod`, `purpose`, `reason`). Marks the original `CANCELLED`, creates a linked `PENDING` follow-up (`rescheduledFrom`/`rescheduledTo`), and logs `FOLLOW_UP_RESCHEDULED` (`201 Created`).

### `POST /api/v1/followups/:id/cancel`

Cancels a `PENDING` follow-up (optional `reason`) and logs `FOLLOW_UP_CANCELLED`.

---

## Communication & Activity History (`/api/v1/leads/:leadId/activities`)

All endpoints require authentication. Activities are append-only (no `PATCH` or `DELETE` routes).

### `GET /api/v1/leads/:leadId/activities`

**Query Parameters:** `page` (default `1`), `limit` (1–100, default `20`), `order` (`desc` | `asc`, default `desc`).

Returns paginated `items` (with hydrated `actor: { id, name }`) and `pagination`.

### `POST /api/v1/leads/:leadId/activities`

Records a manual communication entry (`type`: `CALL` | `WHATSAPP` | `EMAIL` | `MEETING` | `NOTE`, `description`: 1–2000 chars). Returns `201 Created` with `{ activity }`.

---

## Agentic AI (`/api/v1/ai`)

All endpoints require operator authentication and are rate-limited (`20` requests per `10` minutes per operator; `POST /messages/generate` has a tighter `10` requests per `10` minutes limit). Returns `503` if `GROQ_API_KEY` is not configured.

### `GET /api/v1/ai/health`

Returns `{ configured, model, registeredTools }` without exposing API credentials.

### `POST /api/v1/ai/assistant`

Sends a conversational message (`{ message, conversationId? }`) through the bounded Groq tool-calling loop and returns `{ conversationId, title, reply, structuredLeads, proposals, toolCalls, model }`.

### `POST /api/v1/ai/assistant/stream`

Server-Sent Events (SSE) endpoint (`Content-Type: text/event-stream`) accepting `{ message, conversationId? }`. Streams incremental `start`, `tool_start`, `tool_end`, `delta`, `done`, and `error` events, and aborts upstream Groq inference if the client disconnects.

### `GET /api/v1/ai/conversations`

Lists the authenticated operator's AI conversations (`items`).

### `GET /api/v1/ai/conversations/:id` & `DELETE /api/v1/ai/conversations/:id`

Retrieves or deletes a single conversation owned by the authenticated operator (`404` otherwise).

### `POST /api/v1/ai/messages/generate`

Generates a personalized WhatsApp or email draft (`{ leadId, channel, purpose, tone, language, instructions? }`) using `low` reasoning and returns `{ draft, lead, channel, purpose, tone, language, model }`.

### `GET / POST / PATCH / DELETE /api/v1/ai/messages/drafts`

Manages saved drafts in `ai_message_drafts` (`GET ?leadId=...`, `POST`, `PATCH /:id`, `DELETE /:id`). Never writes to `activities`.

### `GET / POST /api/v1/ai/proposals` & `POST /api/v1/ai/proposals/:id/{approve,reject}`

Lists, creates, approves, or rejects 15-minute approval-gated CRM write proposals (`CREATE_FOLLOW_UP`, `UPDATE_LEAD_STATUS`). Approval performs an atomic single-use claim, revalidates lead state, executes via `followups.js` / `leads.js`, and logs to `ai_action_audit_records` (`409` on replay/stale state, `410` on expiry).
