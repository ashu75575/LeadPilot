# Database Documentation

LeadPilot uses **MongoDB** via the official `mongodb` Node.js driver (v7) without an ODM. Indexes are created on startup by `ensureIndexes` in [backend/src/config/db.js](../backend/src/config/db.js). Multi-document writes use `runInTransaction`, which requires a MongoDB replica set.

## Collections Overview

| Collection | Purpose |
| --- | --- |
| `users` | Provisioned operator account(s) |
| `sessions` | Active operator session tokens (hashed) with TTL expiration |
| `courses` | Course catalog used for lead interest and reporting |
| `leadsources` | Lead acquisition source catalog |
| `leads` | Student enquiry records, status, snapshots, and admission/loss outcomes |
| `followups` | Scheduled follow-up tasks linked to leads |
| `activities` | Append-only chronological audit & communication log per lead |
| `appsettings` | Optional settings document (`preferences.timezone`) read by [timezone.js](../backend/src/utils/timezone.js) |
| `ai_conversations` | Operator-scoped AI Assistant multi-turn conversations |
| `ai_message_drafts` | Saved AI-generated WhatsApp/email drafts per lead |
| `ai_action_proposals` | 15-minute approval-gated AI write proposals (`CREATE_FOLLOW_UP`, `UPDATE_LEAD_STATUS`) |
| `ai_action_audit_records` | Audit log of AI tool calls, proposal approvals/rejections, and executions |
| `ai_recommendations` | Indexed collection reserved for Phase 4 Autonomous Follow-up Agent |

---

## Collection Schemas

### `users`

Created/updated via `npm run seed:operator` ([seed-operator.js](../backend/src/scripts/seed-operator.js)).

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `name` | `string` | Yes | Operator display name |
| `email` | `string` | Yes | Lowercase trimmed email; unique index |
| `passwordHash` | `string` | Yes | Argon2id hash |
| `isActive` | `boolean` | Yes | Must be `true` to log in or validate sessions |
| `passwordChangedAt` | `Date` | Yes | Invalidates sessions created before this timestamp |
| `createdAt` | `Date` | Yes | Set on insert |
| `updatedAt` | `Date` | Yes | Updated on upsert |

### `sessions`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `userId` | `ObjectId` | Yes | References `users._id` |
| `tokenHash` | `string` | Yes | SHA-256 hex digest of the raw 32-byte cookie token; unique index |
| `createdAt` | `Date` | Yes | Checked against `users.passwordChangedAt` |
| `expiresAt` | `Date` | Yes | TTL index (`expireAfterSeconds: 0`) |

### `courses`

Auto-seeded with 4 default courses by `ensureDefaultCatalog` if empty.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `name` | `string` | Yes | Course display name |
| `slug` | `string` | Yes | Unique slug |
| `description` | `string` | No | Short description |
| `duration` | `object` | No | `{ value: number, unit: string }` |
| `fee` | `object` | No | `{ amount: number, currency: string }` |
| `isActive` | `boolean` | Yes | Active courses appear in dropdowns |
| `createdAt` | `Date` | Yes | Creation timestamp |
| `updatedAt` | `Date` | Yes | Update timestamp |

### `leadsources`

Auto-seeded with 5 default sources by `ensureDefaultCatalog` if empty.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `name` | `string` | Yes | Source display name |
| `slug` | `string` | Yes | Unique slug |
| `description` | `string` | No | Short description |
| `isActive` | `boolean` | Yes | Active sources appear in dropdowns |
| `createdAt` | `Date` | Yes | Creation timestamp |
| `updatedAt` | `Date` | Yes | Update timestamp |

### `leads`

| Field | Type | Required | Notes / Validation |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `student.fullName` | `string` | Yes | 1–120 chars |
| `student.mobile` | `string` | Yes | Display mobile string |
| `student.mobileNormalized` | `string` | Yes | Digits only (strips leading `91` on 12-digit or `0` on 11-digit numbers); 10–15 digits |
| `student.alternateMobile` | `string \| null` | No | 10–15 digits if provided |
| `student.email` | `string \| null` | No | Lowercase valid email, <= 160 chars |
| `student.location` | `string \| null` | No | <= 120 chars |
| `student.educationLevel` | `string \| null` | No | <= 120 chars |
| `student.guardian.name` | `string \| null` | No | <= 120 chars |
| `student.guardian.mobile` | `string \| null` | No | 10–15 digits if provided |
| `course.courseId` | `ObjectId` | Yes | References active `courses._id` |
| `course.nameSnapshot` | `string` | Yes | Course name snapshot at assignment time |
| `source.sourceId` | `ObjectId` | Yes | References active `leadsources._id` |
| `source.nameSnapshot` | `string` | Yes | Source name snapshot at assignment time |
| `learningPreference.mode` | `string \| null` | No | `ONLINE` \| `OFFLINE` \| `HYBRID` |
| `learningPreference.preferredBatch` | `string \| null` | No | <= 100 chars |
| `expectedBudget` | `number \| null` | No | Finite non-negative number |
| `remarks` | `string \| null` | No | <= 2000 chars |
| `status` | `string` | Yes | `NEW` \| `CONTACTED` \| `INTERESTED` \| `FOLLOW_UP` \| `CONVERTED` \| `LOST` |
| `priority` | `string` | Yes | `LOW` \| `MEDIUM` \| `HIGH` (default `MEDIUM`) |
| `admission` | `object \| null` | Conditional | `{ admissionDate: Date, enrolledCourseName: string, finalFee: number \| null }` when `CONVERTED` |
| `loss` | `object \| null` | Conditional | `{ reason: string, remarks: string \| null }` when `LOST` |
| `convertedAt` | `Date \| null` | No | Set when marked `CONVERTED` |
| `lostAt` | `Date \| null` | No | Set when marked `LOST` |
| `lastContactedAt` | `Date \| null` | No | Set on first transition to `CONTACTED` |
| `isArchived` | `boolean` | Yes | Default `false` |
| `archivedAt` | `Date \| null` | No | Set when archived |
| `createdAt` | `Date` | Yes | Creation timestamp |
| `updatedAt` | `Date` | Yes | Last modification timestamp |

### `followups`

| Field | Type | Required | Notes / Validation |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `leadId` | `ObjectId` | Yes | References `leads._id` |
| `scheduledAt` | `Date` | Yes | Valid ISO timestamp |
| `communicationMethod` | `string` | Yes | `CALL` \| `WHATSAPP` \| `EMAIL` \| `MEETING` |
| `purpose` | `string` | Yes | 1–500 chars |
| `status` | `string` | Yes | `PENDING` \| `COMPLETED` \| `CANCELLED` (`OVERDUE` is derived at read time) |
| `completedAt` | `Date \| null` | No | Set on completion |
| `outcome` | `string \| null` | No | Required on completion (<= 500 chars) |
| `completionRemarks` | `string \| null` | No | <= 1000 chars |
| `cancelledAt` | `Date \| null` | No | Set on cancellation or reschedule |
| `cancellationReason` | `string \| null` | No | <= 500 chars |
| `rescheduledFrom` | `ObjectId \| null` | No | References previous `followups._id` |
| `rescheduledTo` | `ObjectId \| null` | No | References replacement `followups._id` |
| `createdAt` | `Date` | Yes | Creation timestamp |
| `updatedAt` | `Date` | Yes | Last modification timestamp |

### `activities`

Append-only audit and communication records.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Yes | Primary key |
| `leadId` | `ObjectId` | Yes | References `leads._id` |
| `type` | `string` | Yes | Manual (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`, `NOTE`) or system event type |
| `description` | `string` | Yes | <= 2000 chars for manual entries |
| `communicationMethod` | `string \| null` | No | Set for communication activities and follow-up events |
| `previousValue` | `any` | No | Previous state snapshot for system events |
| `newValue` | `any` | No | New state snapshot for system events |
| `followUpId` | `ObjectId \| null` | No | References `followups._id` when related to a follow-up |
| `metadata` | `object \| null` | No | Additional context (e.g., `duplicateConfirmed`, `previousFollowUpId`) |
| `actorId` | `ObjectId` | Yes | References `users._id` |
| `createdAt` | `Date` | Yes | Event timestamp |

---

## Indexes

Defined in `ensureIndexes` ([backend/src/config/db.js](../backend/src/config/db.js#L7-L25)):

| Collection | Index Key(s) | Options | Purpose |
| --- | --- | --- | --- |
| `users` | `{ email: 1 }` | `unique: true` | Fast operator lookup & unique email |
| `sessions` | `{ tokenHash: 1 }` | `unique: true` | Session verification |
| `sessions` | `{ expiresAt: 1 }` | `expireAfterSeconds: 0` | Automatic TTL cleanup of expired sessions |
| `leads` | `{ 'student.mobileNormalized': 1 }` | — | Duplicate mobile detection & search |
| `leads` | `{ isArchived: 1, createdAt: -1 }` | — | Default active/archived listing |
| `leads` | `{ status: 1, createdAt: -1 }` | — | Status filtering & sorting |
| `courses` | `{ slug: 1 }` | `unique: true` | Catalog uniqueness |
| `courses` | `{ isActive: 1 }` | — | Active course options query |
| `leadsources` | `{ slug: 1 }` | `unique: true` | Catalog uniqueness |
| `leadsources` | `{ isActive: 1 }` | — | Active source options query |
| `followups` | `{ status: 1, scheduledAt: 1 }` | — | Overdue, due-today, upcoming queue queries |
| `followups` | `{ leadId: 1, scheduledAt: 1 }` | — | Per-lead next follow-up lookup |
| `activities` | `{ leadId: 1, createdAt: -1 }` | — | Chronological lead timeline |
| `ai_conversations` | `{ operatorId: 1, updatedAt: -1 }` | — | Operator conversation history listing |
| `ai_recommendations` | `{ status: 1, createdAt: -1 }` | — | Active recommendation queries (Phase 4) |
| `ai_recommendations` | `{ leadId: 1, status: 1 }` | — | Per-lead duplicate prevention (Phase 4) |
| `ai_recommendations` | `{ expiresAt: 1 }` | — | Expiration queries (Phase 4) |
| `ai_message_drafts` | `{ leadId: 1, createdAt: -1 }` | — | Saved drafts per lead |
| `ai_action_proposals` | `{ operatorId: 1, status: 1, expiresAt: 1 }` | — | Pending/expired proposal lookup |
| `ai_action_audit_records` | `{ operatorId: 1, createdAt: -1 }` | — | AI action audit trail |

## Relationships

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o{ activities : "performs (actorId)"
    courses ||--o{ leads : "referenced by (course.courseId)"
    leadsources ||--o{ leads : "referenced by (source.sourceId)"
    leads ||--o{ followups : "has (leadId)"
    leads ||--o{ activities : "has (leadId)"
    followups ||--o| followups : "rescheduledFrom / rescheduledTo"
    followups ||--o{ activities : "referenced by (followUpId)"
```
