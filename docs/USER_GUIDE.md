# Operator User Guide

This guide explains how an institute operator uses LeadPilot for daily admissions and enquiry management.

## 1. Logging In and Out

1. Navigate to `/login` (unauthenticated visits to protected pages redirect to `/login`).
2. Enter your provisioned operator **Email** and **Password**, then click **Sign in**.
   - Use the eye icon to toggle password visibility; a Caps Lock indicator warns if Caps Lock is active.
   - If demo mode is enabled on the deployment, click **Explore with demo account** to enter the demo workspace (permanent lead deletion is disabled in demo mode).
3. Upon successful sign-in, you are redirected to `/dashboard`.
4. To sign out, click the sign-out control in the navigation sidebar/header, which clears your session cookie and returns you to `/login`.

![Operator Login](screenshots/login.png)

## 2. Viewing the Dashboard

The **Dashboard** (`/dashboard`) shows the current operational state of the institute:

- **Seven Operational KPIs:** Total leads, New leads, Interested leads, Pending follow-ups, Converted leads, Lost leads, and Upcoming follow-ups. Clicking any card opens the corresponding filtered view in **Leads** or **Follow-ups**.
- **Pipeline Status:** Visual breakdown of active leads across all 6 stages (`NEW`, `CONTACTED`, `INTERESTED`, `FOLLOW_UP`, `CONVERTED`, `LOST`).
- **Follow-up Queue:** Summary counts for **Overdue**, **Due today**, and **Upcoming**, plus a prioritized list of overdue and due-today callbacks. Click any item to open that student's lead detail page.
- **Recent Activity:** The latest lead and follow-up events across the workspace.

![Operational Dashboard](screenshots/dashboard.png)

## 3. Managing Leads

Open **Leads** (`/leads`) from the sidebar.

### Creating a Lead

1. Click **New lead** and fill in required fields: **Full name**, **Mobile**, **Course**, and **Lead source** (plus optional email, alternate mobile, guardian details, location, education level, learning mode, preferred batch, expected budget, priority, and remarks).
2. **Duplicate Detection:** As you enter a mobile number, the system checks for existing leads with the same normalized number. If a match exists, saving requires confirming duplicate creation and providing a **Duplicate reason** (recorded in the activity log).

![Add New Lead Modal](screenshots/add-lead-modal.png)

### Searching & Filtering

- Search by student name, mobile number, or email.
- Filter by **Status**, **Priority** (`LOW`, `MEDIUM`, `HIGH`), **Course**, **Source**, **Learning mode** (`ONLINE`, `OFFLINE`, `HYBRID`), **Archive scope** (`active`, `archived`, `all`), or **Created date range**.
- Sort by newest, oldest, recently updated, or student name.

![Leads Directory](screenshots/leads-directory.png)

### Updating Lead Status

Open a lead (`/leads/[id]`) or use the lead actions menu to change status:

- **Active stages:** `NEW`, `CONTACTED`, `INTERESTED`, `FOLLOW_UP` (optional note).
- **Converting (`CONVERTED`):** Requires **Admission date** and **Enrolled course** (optional **Final fee**). Automatically cancels any pending follow-ups for that lead.
- **Marking Lost (`LOST`):** Requires **Loss reason** (optional **Loss remarks**). Automatically cancels any pending follow-ups for that lead.
- **Reopening:** Moving a `CONVERTED` or `LOST` lead back to an active stage requires an explicit **Reopen reason**.

### Archiving, Restoring & Deleting

- **Archive:** Removes a lead from default active views while keeping its follow-ups and activity history intact. Archived leads must be restored before editing or changing status.
- **Restore:** Returns an archived lead to active enquiries.
- **Delete:** Permanently removes the lead along with all its follow-ups and activity history.

## 4. Scheduling and Managing Follow-Ups

Open **Follow-ups** (`/follow-ups`) from the sidebar or schedule directly from a lead's detail page.

- **Queue Views:** Switch between **Overdue**, **Today**, **Upcoming**, **Completed**, **Cancelled**, and **All**.
- **Filter & Search:** Narrow by communication method (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`) or student name/mobile.
- **Schedule:** Select an eligible lead (active and non-terminal), date/time, method, and purpose.
- **Actions on Pending Follow-Ups:**
  - **Edit:** Update scheduled time, method, or purpose.
  - **Complete:** Record the **Outcome** (required) and optional remarks.
  - **Reschedule:** Pick a new date/time (and optional method, purpose, or reason). The old task is marked `CANCELLED` and linked to the new `PENDING` follow-up.
  - **Cancel:** Mark `CANCELLED` with an optional reason.

<p align="left">
  <img src="screenshots/followups-mobile.png" alt="Follow-ups Queue (Mobile)" width="360" />
  <img src="screenshots/schedule-followup-mobile.png" alt="Schedule Follow-up Modal (Mobile)" width="360" />
</p>

## 5. Accessing & Logging Lead History

On any lead's detail page (`/leads/[id]`):

- **Activity Timeline:** Displays all system events (creation, field edits, priority/status changes, follow-up actions) and manual communications in chronological order.
- **Log Communication:** Record a **Call**, **WhatsApp**, **Email**, **Meeting**, or **Note** with a description. Entries are append-only and cannot be edited or deleted.

![Lead Detail](screenshots/lead-detail.png)

## 6. Generating and Interpreting Reports

Open **Reports** (`/reports`) from the sidebar:

1. Choose a **Reporting period** from the dropdown:
   - **Daily (Today)**
   - **Weekly (7 days)**
   - **Monthly (This month)**
   - **Last 30 days**
   - **All time**
2. Review **Leads generated**, **Conversions** (and period conversion %), **Overall conversion / win rate**, and **Loss rate**.
3. Inspect the **Lead generation & conversion trend** bar chart for daily enquiry volume across the selected period.
4. Use **Lead-source analysis** and **Course conversion breakdown** to compare volume, converted count, and conversion percentage per source/course. Click any row to drill down into matching leads.

![Reports & Analytics](screenshots/reports.png)

## 7. Using the AI Assistant & Message Generator

### AI Assistant (`/ai-assistant`)

1. Open **AI Assistant** from the sidebar and type a question or pick a suggested prompt (e.g., *"Which leads have overdue follow-ups?"* or *"Summarize the current CRM performance"*).
2. Responses stream in real time. Click the **Stop** button (square icon) at any time to cancel generation.
3. Click any **Lead Card** below a response to open that student's profile (`/leads/[id]`). Action buttons under a response either navigate directly, run a quick query, or prefill the composer so you can type your own edits.
4. When you ask the AI to schedule a follow-up or update a lead's status, it creates a **15-minute pending proposal card**. Review the details and click **Approve** to execute or **Reject** to discard—nothing changes in the CRM until you approve.

### AI Message Generator (Lead Details & Follow-ups)

1. Open a lead (`/leads/[id]`) and click **Draft message**, or choose **Draft AI message** from a follow-up row's action menu in `/follow-ups`.
2. Select **Channel** (`WhatsApp` or `Email`), **Purpose**, **Tone**, **Language**, and any optional instructions, then click **Generate draft**.
3. Edit the generated text as needed, **Copy** it to send manually, or **Save draft** to store it for later. Saving or copying a draft never marks it as sent or adds an activity entry.
