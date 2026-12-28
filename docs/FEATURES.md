# Features

This document describes the modules implemented in LeadPilot (Version 1) and distinguishes implemented behavior from planned enhancements.

## Implemented Modules

### 1. Authentication

- **Purpose:** Restricts access to a single provisioned institute operator.
- **Implemented:**
  - Email + password login (`POST /api/v1/auth/login`) with client-side and server-side validation.
  - Optional demo workspace sign-in (`GET /api/v1/auth/demo-status`, `POST /api/v1/auth/demo`) when `DEMO_MODE=true` and `DEMO_OPERATOR_EMAIL` is set; disables permanent lead deletion (`403 Forbidden`).
  - Session persistence via `httpOnly` cookie (`GET /api/v1/auth/me` on app mount).
  - Sign-out (`POST /api/v1/auth/logout`) that deletes the server session and clears the cookie.
  - Operator provisioning via CLI (`npm run seed:operator` in `backend/`).
- **Not in Version 1:** Public signup, self-service password reset, multi-user accounts, or role-based access control.

![Operator Login](screenshots/login.png)

### 2. Dashboard

- **Purpose:** Provides an immediate view of current operational state without historical clutter.
- **Implemented:**
  - **Seven operational KPI cards** linking directly to filtered views:
    - Total leads (`lifetime.totalActive`, with archived count)
    - New leads (`status=NEW`)
    - Interested leads (`status=INTERESTED`)
    - Pending follow-ups (`followUps.pending`, with overdue & due-today counts)
    - Converted leads (`status=CONVERTED`)
    - Lost leads (`status=LOST`)
    - Upcoming follow-ups (`followUps.upcoming`)
  - **Pipeline status bar:** Visual distribution across all 6 lead stages.
  - **Compact follow-up queue:** Overdue, due-today, and upcoming summary strip plus up to 5 prioritized overdue/due-today items (`attentionQueue`).
  - **Recent activity:** Latest 8 activity entries across leads.
  - **Quick navigation:** Direct links to Leads, Follow-ups, and Reports.

![Operational Dashboard](screenshots/dashboard.png)

### 3. Lead Management

- **Purpose:** End-to-end tracking of student enquiries from initial capture to admission or loss.
- **Implemented:**
  - **Create & Edit Leads:** Student details (`fullName`, `mobile`, `alternateMobile`, `email`, `location`, `educationLevel`), guardian details (`guardianName`, `guardianMobile`), course & source selection, learning preference (`ONLINE`, `OFFLINE`, `HYBRID`, `preferredBatch`), `expectedBudget`, `priority` (`LOW`, `MEDIUM`, `HIGH`), and `remarks`.
  - **Duplicate Mobile Detection:** Live lookup (`GET /api/v1/leads/duplicates`) and server-side `409 Conflict` guard on creation unless `confirmDuplicate: true` with a mandatory `duplicateReason` is provided.
  - **Search, Filter & Sort:** Search by name, mobile, normalized mobile, or email; filter by `status`, `priority`, `learningMode`, `courseId`, `sourceId`, `archived` (`active` | `archived` | `all`), `eligibleOnly`, and `createdFrom`/`createdTo` date range; sort by `createdAt_desc`, `createdAt_asc`, `updatedAt_desc`, or `name_asc`; paginate (`page`, `limit`).
  - **Status Workflow:** Enforced transitions across `NEW`, `CONTACTED`, `INTERESTED`, `FOLLOW_UP`, `CONVERTED`, and `LOST`:
    - `CONVERTED` requires `admissionDate` and `enrolledCourseName` (optional `finalFee`) and automatically cancels pending follow-ups.
    - `LOST` requires `lossReason` (optional `lossRemarks`) and automatically cancels pending follow-ups.
    - Reopening from `CONVERTED` or `LOST` requires an explicit `reopenReason` and clears prior admission/loss snapshots.
  - **Archive, Restore & Permanent Delete:** Soft-archiving (`isArchived: true`) preserves follow-ups and history; permanent deletion removes the lead along with its follow-ups and activities transactionally.
  - **Lead Detail Page (`/leads/[id]`):** Full profile, next scheduled follow-up, status controls, follow-up scheduling, and chronological activity timeline.

![Leads Directory](screenshots/leads-directory.png)
![Add New Lead Modal](screenshots/add-lead-modal.png)
![Lead Detail](screenshots/lead-detail.png)

### 4. Follow-Up Management

- **Purpose:** Dedicated task queue for scheduled callbacks and meetings, independent of lead status.
- **Implemented:**
  - **Queue Views:** `overdue` (derived from `PENDING` + `scheduledAt < now`), `today`, `upcoming`, `completed`, `cancelled`, and `all` with live tab counts.
  - **Filtering & Sorting:** Filter by `method` (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`), `leadId`, or student `search`; sort by `scheduledAt_asc`, `scheduledAt_desc`, or `updatedAt_desc`.
  - **Lifecycle Actions:**
    - **Schedule:** Rejects archived, converted, or lost leads (`409`).
    - **Edit:** Allowed only while `PENDING`.
    - **Complete:** Records `outcome`, optional `completionRemarks`, and `completedAt`.
    - **Reschedule:** Marks the original follow-up `CANCELLED` (`rescheduledTo`) and creates a linked `PENDING` replacement (`rescheduledFrom`) in a single transaction.
    - **Cancel:** Marks `PENDING` follow-up `CANCELLED` with an optional `reason`.

<p align="left">
  <img src="screenshots/followups-mobile.png" alt="Follow-ups Queue (Mobile)" width="360" />
  <img src="screenshots/schedule-followup-mobile.png" alt="Schedule Follow-up Modal (Mobile)" width="360" />
</p>

### 5. Activity & History Tracking

- **Purpose:** Provides a complete, tamper-resistant audit trail per lead.
- **Implemented:**
  - **Automatic System Events:** `LEAD_CREATED`, `LEAD_UPDATED`, `LEAD_PRIORITY_CHANGED`, `LEAD_STATUS_CHANGED`, `LEAD_CONVERTED`, `LEAD_LOST`, `LEAD_REOPENED`, `LEAD_ARCHIVED`, `LEAD_RESTORED`, `FOLLOW_UP_SCHEDULED`, `FOLLOW_UP_UPDATED`, `FOLLOW_UP_COMPLETED`, `FOLLOW_UP_RESCHEDULED`, `FOLLOW_UP_CANCELLED`.
  - **Manual Communication Logs:** Operators can log `CALL`, `WHATSAPP`, `EMAIL`, `MEETING`, or `NOTE` entries with a description (`POST /api/v1/leads/:leadId/activities`).
  - **Append-Only:** No `PATCH` or `DELETE` endpoints exist for activities.

### 6. Reports & Analytics

- **Purpose:** Period-bounded business performance and conversion analysis.
- **Implemented:**
  - **Reporting Period Selector:** Daily (`today`), Weekly (`7d`), Monthly (`this_month`), Last 30 days (`30d`), and All time (`all`).
  - **Period KPIs:** Leads generated, admissions/conversions, period conversion percentage, overall conversion/win rate, and loss rate.
  - **Historical Performance Trend:** Daily bar chart of new enquiries and conversions (`dailyTrend`).
  - **Lead-Source Analysis:** Lead volume, converted count, and conversion percentage per source, with drill-down links to `/leads?sourceId=...`.
  - **Course Conversion Breakdown:** Lead volume, converted count, and conversion percentage per course, with drill-down links to `/leads?courseId=...`.
- **Not in Version 1:** Custom arbitrary start/end date-range picker in Reports, CSV/PDF report export.

![Reports & Analytics](screenshots/reports.png)

### 7. Settings

- **Purpose:** Workspace appearance and service diagnostics.
- **Implemented:**
  - Theme selector (`light` default, `dark`, `system`) persisted in browser `localStorage`.
  - Live backend & database health status card (`GET /api/v1/health`).

### 8. AI CRM Assistant (`/ai-assistant`)

- **Purpose:** Natural-language interface over live CRM records with real-time streaming responses.
- **Implemented:**
  - Real-time **Server-Sent Events (SSE)** streaming (`POST /api/v1/ai/assistant/stream`) via `groq-sdk` (`openai/gpt-oss-120b` default) with Stop Generating (`AbortController`), smart auto-scroll, and distinct `generating`, `completed`, `cancelled`, and `failed` states.
  - **11 read-only CRM tools** validated with Zod: `search_leads`, `get_lead_details`, `get_lead_activities`, `get_lead_followup_history`, `get_pending_followups`, `get_overdue_followups`, `get_courses`, `get_lead_sources`, `get_crm_overview`, `get_lead_conversion_analytics`, and `get_lead_source_analytics`.
  - Server-persisted multi-turn conversations (`ai_conversations`) with history sidebar/drawer and deletion.
  - Sanitized GitHub-Flavored Markdown (`react-markdown` + `remark-gfm` + `rehype-sanitize`), DB-backed clickable Lead Cards, and safe interactive UI blocks (`ui-chart`, `ui-actions` with `prefill`/`href`/`prompt`, `ui-select`, `ui-checklist`).

### 9. AI Communication Assistant

- **Purpose:** Generates personalized WhatsApp and email drafts from a lead's profile, course interest, follow-ups, and recent interactions.
- **Implemented:**
  - Embedded in **Lead Details** (`/leads/[id]`) and **Follow-ups** (`/follow-ups`).
  - Supports channel (`WHATSAPP`, `EMAIL`), purpose, tone, language (`English`, `Hindi`, `Hinglish`), and optional instructions using low-reasoning Groq inference.
  - Editable draft area with regenerate, copy, and `ai_message_drafts` save/update/delete.
  - Never sends external messages automatically or logs unsent drafts into `activities`.

### 10. Approval-Gated AI Actions

- **Purpose:** Allows the AI Assistant to propose CRM writes safely without executing them autonomously.
- **Implemented:**
  - Proposal-only tools (`propose_create_followup`, `propose_update_lead_status`) create `ai_action_proposals` records with a **15-minute** expiration window.
  - Interactive `ActionProposalCard` with **Approve** and **Reject** controls.
  - Atomic single-use claim, lead-state revalidation (checking archive state, eligibility, and prior status snapshot), transactional execution via existing `followups.js` / `leads.js` services, and `ai_action_audit_records` logging.
- **Planned (Phase 4):** Inngest-scheduled Autonomous Follow-up Agent generating 48-hour background recommendations on Dashboard and Follow-ups.
- **Not in Version 1:** UI or API to manage courses, lead sources, operator profile/password, or institute timezone (the backend reads `appsettings.preferences.timezone` if present in MongoDB, otherwise falls back to `APP_TIMEZONE`).

## Related Documentation

- [Architecture](ARCHITECTURE.md)
- [API Reference](API.md)
- [Operator User Guide](USER_GUIDE.md)
