import type {
  ActivityCommunicationMethod,
  FollowUpDisplayStatus,
  LeadStatus,
  PriorityLevel,
} from "@/components/shared/status-badge";

export const GITHUB_REPO_URL = "https://github.com/ashu75575/LeadPilot";

export const DOC_LINKS = [
  {
    code: "01",
    title: "Architecture",
    description: "Decoupled Next.js + Express 5 + MongoDB design",
    file: "docs/ARCHITECTURE.md",
    href: `${GITHUB_REPO_URL}/blob/main/docs/ARCHITECTURE.md`,
  },
  {
    code: "02",
    title: "Features",
    description: "Implemented v1 modules and explicit scope boundaries",
    file: "docs/FEATURES.md",
    href: `${GITHUB_REPO_URL}/blob/main/docs/FEATURES.md`,
  },
  {
    code: "03",
    title: "API Reference",
    description: "REST endpoints, query params, and error contracts",
    file: "docs/API.md",
    href: `${GITHUB_REPO_URL}/blob/main/docs/API.md`,
  },
  {
    code: "04",
    title: "Database Schema",
    description: "Collections, indexes, and transaction boundaries",
    file: "docs/DATABASE.md",
    href: `${GITHUB_REPO_URL}/blob/main/docs/DATABASE.md`,
  },
  {
    code: "05",
    title: "Authentication",
    description: "Argon2id, opaque sessions, CSRF, and rate limiting",
    file: "docs/AUTHENTICATION.md",
    href: `${GITHUB_REPO_URL}/blob/main/docs/AUTHENTICATION.md`,
  },
  {
    code: "06",
    title: "Contributing",
    description: "Local setup, verification checks, and PR guidelines",
    file: "CONTRIBUTING.md",
    href: `${GITHUB_REPO_URL}/blob/main/CONTRIBUTING.md`,
  },
] as const;

export const TECH_STACK = [
  "Next.js 16",
  "React 19",
  "TypeScript",
  "Tailwind CSS v4",
  "Express 5",
  "MongoDB v7",
  "Argon2id",
  "Groq SDK",
  "Zod",
] as const;

/**
 * Sample workspace records mirrored directly from
 * `backend/src/scripts/seed-sample-leads.js`.
 * Always labelled as sample data inside product previews.
 */
export interface SampleLead {
  id: string;
  fullName: string;
  mobile: string;
  course: string;
  source: string;
  status: LeadStatus;
  priority: PriorityLevel;
  nextFollowUp: string | null;
  nextFollowUpStatus: FollowUpDisplayStatus | null;
  daysAgo: number;
  convertedDaysAgo?: number;
  isArchived?: boolean;
}

export const SAMPLE_LEADS: SampleLead[] = [
  {
    id: "rohan",
    fullName: "Rohan Verma",
    mobile: "+91 97654 11022",
    course: "Foundation Class 10",
    source: "Referral",
    status: "NEW",
    priority: "MEDIUM",
    nextFollowUp: "In 2 days · Meeting",
    nextFollowUpStatus: "PENDING",
    daysAgo: 0,
  },
  {
    id: "kabir",
    fullName: "Kabir Malhotra",
    mobile: "+91 98220 11223",
    course: "CUET UG Preparation",
    source: "Social Media",
    status: "NEW",
    priority: "HIGH",
    nextFollowUp: "In 3 days · Call",
    nextFollowUpStatus: "PENDING",
    daysAgo: 0,
  },
  {
    id: "ananya",
    fullName: "Ananya Deshmukh",
    mobile: "+91 98330 22334",
    course: "NEET UG Target Batch",
    source: "Phone Enquiry",
    status: "NEW",
    priority: "LOW",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 0,
  },
  {
    id: "priya",
    fullName: "Priya Nair",
    mobile: "+91 98111 22334",
    course: "NEET UG Target Batch",
    source: "Walk-in Counselling",
    status: "FOLLOW_UP",
    priority: "MEDIUM",
    nextFollowUp: "Today · WhatsApp",
    nextFollowUpStatus: "PENDING",
    daysAgo: 1,
  },
  {
    id: "aarav",
    fullName: "Aarav Sharma",
    mobile: "+91 98765 43210",
    course: "JEE Main & Advanced Integrated",
    source: "Website Enquiry",
    status: "INTERESTED",
    priority: "HIGH",
    nextFollowUp: "2h overdue · Call",
    nextFollowUpStatus: "OVERDUE",
    daysAgo: 2,
  },
  {
    id: "devansh",
    fullName: "Devansh Kulkarni",
    mobile: "+91 98440 33445",
    course: "JEE Main & Advanced Integrated",
    source: "Phone Enquiry",
    status: "CONTACTED",
    priority: "MEDIUM",
    nextFollowUp: "In 5 days · Email",
    nextFollowUpStatus: "PENDING",
    daysAgo: 3,
  },
  {
    id: "ishita",
    fullName: "Ishita Banerjee",
    mobile: "+91 98550 44556",
    course: "CUET UG Preparation",
    source: "Website Enquiry",
    status: "CONTACTED",
    priority: "HIGH",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 4,
  },
  {
    id: "meera",
    fullName: "Meera Iyer",
    mobile: "+91 99001 44556",
    course: "JEE Main & Advanced Integrated",
    source: "Website Enquiry",
    status: "CONVERTED",
    priority: "HIGH",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 5,
    convertedDaysAgo: 1,
  },
  {
    id: "tanya",
    fullName: "Tanya Kapoor",
    mobile: "+91 98770 66778",
    course: "NEET UG Target Batch",
    source: "Referral",
    status: "INTERESTED",
    priority: "HIGH",
    nextFollowUp: "1d overdue · WhatsApp",
    nextFollowUpStatus: "OVERDUE",
    daysAgo: 6,
  },
  {
    id: "sneha",
    fullName: "Sneha Patel",
    mobile: "+91 98990 88990",
    course: "CUET UG Preparation",
    source: "Referral",
    status: "FOLLOW_UP",
    priority: "HIGH",
    nextFollowUp: "Today · Email",
    nextFollowUpStatus: "PENDING",
    daysAgo: 8,
  },
  {
    id: "siddharth",
    fullName: "Siddharth Joshi",
    mobile: "+91 98660 55667",
    course: "Foundation Class 10",
    source: "Walk-in Counselling",
    status: "CONTACTED",
    priority: "LOW",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 12,
  },
  {
    id: "nisha",
    fullName: "Nisha Gupta",
    mobile: "+91 97220 10101",
    course: "Foundation Class 10",
    source: "Walk-in Counselling",
    status: "CONVERTED",
    priority: "HIGH",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 14,
    convertedDaysAgo: 4,
  },
  {
    id: "arjun",
    fullName: "Arjun Reddy",
    mobile: "+91 98880 77889",
    course: "JEE Main & Advanced Integrated",
    source: "Social Media",
    status: "INTERESTED",
    priority: "MEDIUM",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 15,
  },
  {
    id: "vikram",
    fullName: "Vikram Singh",
    mobile: "+91 97110 99001",
    course: "NEET UG Target Batch",
    source: "Phone Enquiry",
    status: "FOLLOW_UP",
    priority: "MEDIUM",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 18,
  },
  {
    id: "rahul",
    fullName: "Rahul Menon",
    mobile: "+91 97330 20202",
    course: "CUET UG Preparation",
    source: "Website Enquiry",
    status: "CONVERTED",
    priority: "MEDIUM",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 22,
    convertedDaysAgo: 10,
  },
  {
    id: "pooja",
    fullName: "Pooja Chauhan",
    mobile: "+91 97440 30303",
    course: "JEE Main & Advanced Integrated",
    source: "Social Media",
    status: "LOST",
    priority: "LOW",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 25,
  },
  {
    id: "aditya",
    fullName: "Aditya Rao",
    mobile: "+91 97550 40404",
    course: "NEET UG Target Batch",
    source: "Phone Enquiry",
    status: "LOST",
    priority: "MEDIUM",
    nextFollowUp: null,
    nextFollowUpStatus: null,
    daysAgo: 42,
  },
];

export const SAMPLE_ARCHIVED_COUNT = 1;

export interface SampleFollowUp {
  id: string;
  leadName: string;
  course: string;
  method: Exclude<ActivityCommunicationMethod, "NOTE">;
  bucket: "overdue" | "today" | "upcoming" | "completed";
  status: FollowUpDisplayStatus;
  whenLabel: string;
  purpose: string;
  outcome?: string;
}

export const SAMPLE_FOLLOWUPS: SampleFollowUp[] = [
  {
    id: "fu-aarav",
    leadName: "Aarav Sharma",
    course: "JEE Main & Advanced Integrated",
    method: "CALL",
    bucket: "overdue",
    status: "OVERDUE",
    whenLabel: "2h overdue",
    purpose: "Confirm weekend scholarship test slot and fee structure questions",
  },
  {
    id: "fu-tanya",
    leadName: "Tanya Kapoor",
    course: "NEET UG Target Batch",
    method: "WHATSAPP",
    bucket: "overdue",
    status: "OVERDUE",
    whenLabel: "1d overdue",
    purpose: "Follow up on NEET Biology demo feedback",
  },
  {
    id: "fu-priya",
    leadName: "Priya Nair",
    course: "NEET UG Target Batch",
    method: "WHATSAPP",
    bucket: "today",
    status: "PENDING",
    whenLabel: "Today · 4:30 PM",
    purpose: "Share NEET UG batch schedule and hostel brochure",
  },
  {
    id: "fu-sneha",
    leadName: "Sneha Patel",
    course: "CUET UG Preparation",
    method: "EMAIL",
    bucket: "today",
    status: "PENDING",
    whenLabel: "Today · 6:00 PM",
    purpose: "Email CUET scholarship eligibility criteria",
  },
  {
    id: "fu-rohan",
    leadName: "Rohan Verma",
    course: "Foundation Class 10",
    method: "MEETING",
    bucket: "upcoming",
    status: "PENDING",
    whenLabel: "In 2 days",
    purpose: "In-person parent counselling session",
  },
  {
    id: "fu-kabir",
    leadName: "Kabir Malhotra",
    course: "CUET UG Preparation",
    method: "CALL",
    bucket: "upcoming",
    status: "PENDING",
    whenLabel: "In 3 days",
    purpose: "Explain CUET online live + recorded test series",
  },
  {
    id: "fu-devansh",
    leadName: "Devansh Kulkarni",
    course: "JEE Main & Advanced Integrated",
    method: "EMAIL",
    bucket: "upcoming",
    status: "PENDING",
    whenLabel: "In 5 days",
    purpose: "Send JEE online demo recording and syllabus PDF",
  },
  {
    id: "fu-arjun",
    leadName: "Arjun Reddy",
    course: "JEE Main & Advanced Integrated",
    method: "CALL",
    bucket: "completed",
    status: "COMPLETED",
    whenLabel: "3d ago",
    purpose: "Discuss JEE installment plan options",
    outcome: "Shared 3-installment breakdown",
  },
];

export interface SampleActivity {
  id: string;
  leadName: string;
  eventLabel: string;
  method?: ActivityCommunicationMethod;
  description: string;
  timestamp: string;
  actor: string;
}

export const SAMPLE_TIMELINE: SampleActivity[] = [
  {
    id: "act-1",
    leadName: "Aarav Sharma",
    eventLabel: "Follow-up scheduled",
    method: "CALL",
    description:
      "Confirm weekend scholarship test slot and fee structure questions",
    timestamp: "1d ago",
    actor: "Operator",
  },
  {
    id: "act-2",
    leadName: "Aarav Sharma",
    eventLabel: "WhatsApp",
    method: "WHATSAPP",
    description: "Shared course brochure and batch schedule on WhatsApp",
    timestamp: "2d ago",
    actor: "Operator",
  },
  {
    id: "act-3",
    leadName: "Aarav Sharma",
    eventLabel: "Status changed",
    description: "Moved status from NEW to INTERESTED",
    timestamp: "2d ago",
    actor: "Operator",
  },
  {
    id: "act-4",
    leadName: "Aarav Sharma",
    eventLabel: "Call",
    method: "CALL",
    description:
      "Introductory call with Aarav Sharma regarding JEE Main & Advanced Integrated",
    timestamp: "2d ago",
    actor: "Operator",
  },
  {
    id: "act-5",
    leadName: "Aarav Sharma",
    eventLabel: "Lead created",
    description:
      "Lead captured for JEE Main & Advanced Integrated via Website Enquiry",
    timestamp: "2d ago",
    actor: "System",
  },
];

export const RECENT_ACTIVITY_FEED: SampleActivity[] = [
  {
    id: "rec-1",
    leadName: "Rohan Verma",
    eventLabel: "Follow-up scheduled",
    method: "MEETING",
    description: "In-person parent counselling session",
    timestamp: "Today",
    actor: "Operator",
  },
  {
    id: "rec-2",
    leadName: "Kabir Malhotra",
    eventLabel: "Lead created",
    description: "CUET UG Preparation via Social Media",
    timestamp: "Today",
    actor: "System",
  },
  {
    id: "rec-3",
    leadName: "Meera Iyer",
    eventLabel: "Converted",
    description: "Admitted to JEE Main & Advanced Integrated",
    timestamp: "1d ago",
    actor: "Operator",
  },
  {
    id: "rec-4",
    leadName: "Aarav Sharma",
    eventLabel: "WhatsApp",
    method: "WHATSAPP",
    description: "Shared course brochure and batch schedule",
    timestamp: "2d ago",
    actor: "Operator",
  },
  {
    id: "rec-5",
    leadName: "Arjun Reddy",
    eventLabel: "Follow-up completed",
    method: "CALL",
    description: "Shared 3-installment breakdown",
    timestamp: "3d ago",
    actor: "Operator",
  },
];

export const BENEFITS = [
  {
    label: "OVERDUE · TODAY · UPCOMING",
    title: "Follow-up visibility",
    description:
      "Overdue callbacks are derived automatically from pending tasks and surfaced in a dedicated attention queue.",
  },
  {
    label: "NORMALIZED MOBILE GUARD",
    title: "Organized lead information",
    description:
      "Duplicate mobile checks prevent split histories, while soft-archiving keeps linked notes and timelines intact.",
  },
  {
    label: "ASIA/KOLKATA BOUNDARIES",
    title: "Clearer operational insights",
    description:
      "Period-bounded reports preserve course and source snapshots across daily, weekly, monthly, and all-time views.",
  },
  {
    label: "15-MIN APPROVAL EXPIRY",
    title: "AI-assisted productivity",
    description:
      "Natural-language queries read live CRM data and draft replies, while writes wait for explicit operator approval.",
  },
] as const;

export const AI_IMPLEMENTED = [
  {
    title: "Natural-language CRM queries",
    detail:
      "11 read-only Zod-validated tools covering lead search, details, activities, follow-up queues, courses, sources, and analytics.",
  },
  {
    title: "SSE streaming with cancellation",
    detail:
      "Real-time streamed responses at /ai-assistant with AbortController stop control, sanitized GFM tables, and DB-backed lead cards.",
  },
  {
    title: "WhatsApp & email draft generator",
    detail:
      "Context-aware drafts in English, Hindi, or Hinglish stored in ai_message_drafts — never auto-sent or logged as completed outreach.",
  },
  {
    title: "Approval-gated write actions",
    detail:
      "Follow-up and status proposals expire in 15 minutes, execute atomically once, and re-verify lead state before committing.",
  },
] as const;

export interface AiDemoScenario {
  id: string;
  label: string;
  prompt: string;
  tools: { name: string; result: string }[];
  streamText: string;
  proposal: {
    tool: string;
    target: string;
    change: string;
    precondition: string;
    conflictDetail: string;
    successDetail: string;
  };
}

export const AI_DEMO_SCENARIOS: AiDemoScenario[] = [
  {
    id: "followup",
    label: "Schedule follow-up",
    prompt: "Schedule a follow-up call with Aarav Sharma tomorrow at 11:00 AM.",
    tools: [
      { name: "search_leads", result: "1 active match (INTERESTED)" },
      { name: "get_lead_followup_history", result: "1 overdue, 0 upcoming" },
    ],
    streamText:
      "Aarav Sharma is currently Interested. I prepared a follow-up proposal below for your approval before any database write runs.",
    proposal: {
      tool: "propose_create_followup",
      target: "Aarav Sharma (Sample Lead)",
      change: "CALL · tomorrow 11:00 IST",
      precondition: "status === INTERESTED",
      conflictDetail:
        "409 Conflict — Lead status changed since proposal creation. Execution halted.",
      successDetail:
        "Proposal claimed once via atomic update. Follow-up and audit event committed.",
    },
  },
  {
    id: "status",
    label: "Update lead status",
    prompt: "Move Priya Nair to Interested after today's follow-up call.",
    tools: [
      { name: "get_lead_details", result: "current status: FOLLOW_UP" },
      { name: "get_lead_activities", result: "latest interaction found" },
    ],
    streamText:
      "Priya Nair is currently in Follow-up. Approve the proposal below to apply the status transition with stale-state revalidation.",
    proposal: {
      tool: "propose_update_lead_status",
      target: "Priya Nair (Sample Lead)",
      change: "FOLLOW_UP → INTERESTED",
      precondition: "status === FOLLOW_UP",
      conflictDetail:
        "409 Conflict — Lead state drifted before approval. Execution halted.",
      successDetail:
        "Proposal claimed once via atomic update. Status change and audit entry written.",
    },
  },
];

export type ReportPeriodKey = "7d" | "30d" | "all";

export function computeSampleReport(period: ReportPeriodKey) {
  const maxDays = period === "7d" ? 6 : period === "30d" ? 29 : Number.POSITIVE_INFINITY;
  const scoped = SAMPLE_LEADS.filter((l) => l.daysAgo <= maxDays);
  const admissions = SAMPLE_LEADS.filter(
    (l) => typeof l.convertedDaysAgo === "number" && l.convertedDaysAgo <= maxDays
  ).length;
  const totalActive = SAMPLE_LEADS.length;
  const totalConverted = SAMPLE_LEADS.filter((l) => l.status === "CONVERTED").length;
  const totalLost = SAMPLE_LEADS.filter((l) => l.status === "LOST").length;

  const groupBy = (key: "source" | "course") => {
    const map = new Map<string, { total: number; converted: number }>();
    for (const lead of scoped) {
      const name = lead[key];
      const cur = map.get(name) ?? { total: 0, converted: 0 };
      cur.total += 1;
      if (lead.status === "CONVERTED") cur.converted += 1;
      map.set(name, cur);
    }
    return Array.from(map.entries())
      .map(([name, counts]) => ({
        name,
        total: counts.total,
        converted: counts.converted,
        rate: counts.total > 0 ? Math.round((counts.converted / counts.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  };

  const buckets =
    period === "7d"
      ? [
          { label: "D-6", min: 6, max: 6 },
          { label: "D-5", min: 5, max: 5 },
          { label: "D-4", min: 4, max: 4 },
          { label: "D-3", min: 3, max: 3 },
          { label: "D-2", min: 2, max: 2 },
          { label: "D-1", min: 1, max: 1 },
          { label: "Today", min: 0, max: 0 },
        ]
      : period === "30d"
        ? [
            { label: "W-4", min: 22, max: 29 },
            { label: "W-3", min: 15, max: 21 },
            { label: "W-2", min: 8, max: 14 },
            { label: "W-1", min: 3, max: 7 },
            { label: "Last 3d", min: 0, max: 2 },
          ]
        : [
            { label: "D-45+", min: 30, max: 999 },
            { label: "W-4", min: 22, max: 29 },
            { label: "W-3", min: 15, max: 21 },
            { label: "W-2", min: 8, max: 14 },
            { label: "W-1", min: 0, max: 7 },
          ];

  const trend = buckets.map((b) => ({
    label: b.label,
    count: SAMPLE_LEADS.filter((l) => l.daysAgo >= b.min && l.daysAgo <= b.max).length,
  }));

  return {
    leadsGenerated: scoped.length,
    admissions,
    periodConversionRate:
      scoped.length > 0 ? Number(((admissions / scoped.length) * 100).toFixed(1)) : 0,
    overallConversionRate: Number(((totalConverted / totalActive) * 100).toFixed(1)),
    winRate: Math.round((totalConverted / (totalConverted + totalLost)) * 100),
    lossRate: Number(((totalLost / totalActive) * 100).toFixed(1)),
    totalConverted,
    totalLost,
    totalActive,
    sources: groupBy("source"),
    courses: groupBy("course"),
    trend,
  };
}
