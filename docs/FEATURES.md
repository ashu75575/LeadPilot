# Features

This document describes the modules implemented in LeadPilot (Version 1) and distinguishes implemented behaviour from planned enhancements.

## Implemented Modules

### 1. Authentication

- **Purpose:** Restricts access to a single provisioned institute operator.
- **Implemented:**
  - Email + password login (`POST /api/v1/auth/login`) with client-side and server-side validation.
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
- **Not in Version 1:** UI or API to manage courses, lead sources, operator profile/password, or institute timezone (the backend reads `appsettings.preferences.timezone` if present in MongoDB, otherwise falls back to `APP_TIMEZONE`).

## Related Documentation

- [Architecture](ARCHITECTURE.md)
- [API Reference](API.md)
- [Operator User Guide](USER_GUIDE.md)
