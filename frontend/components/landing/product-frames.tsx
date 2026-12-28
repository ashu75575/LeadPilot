"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CalendarClock,
  Check,
  LayoutDashboard,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  CommunicationMethodBadge,
  FollowUpStatusBadge,
  LeadStatusBadge,
  PriorityBadge,
  type LeadStatus,
} from "@/components/shared/status-badge";
import { cn } from "cn";
import {
  RECENT_ACTIVITY_FEED,
  SAMPLE_ARCHIVED_COUNT,
  SAMPLE_FOLLOWUPS,
  SAMPLE_LEADS,
  SAMPLE_TIMELINE,
  computeSampleReport,
  type ReportPeriodKey,
} from "./landing-data";

const EASE = [0.22, 1, 0.36, 1] as const;

const PIPELINE_SEGMENTS: {
  status: LeadStatus;
  label: string;
  barClass: string;
  dotClass: string;
}[] = [
  { status: "NEW", label: "New", barClass: "bg-status-info-fg", dotClass: "bg-status-info-fg" },
  { status: "CONTACTED", label: "Contacted", barClass: "bg-muted-foreground/60", dotClass: "bg-muted-foreground/60" },
  { status: "INTERESTED", label: "Interested", barClass: "bg-status-warning-fg", dotClass: "bg-status-warning-fg" },
  { status: "FOLLOW_UP", label: "Follow-up", barClass: "bg-status-violet-fg", dotClass: "bg-status-violet-fg" },
  { status: "CONVERTED", label: "Converted", barClass: "bg-status-success-fg", dotClass: "bg-status-success-fg" },
  { status: "LOST", label: "Lost", barClass: "bg-status-danger-fg", dotClass: "bg-status-danger-fg" },
];

const APP_NAV = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "follow-ups", label: "Follow-ups", icon: CalendarClock },
  { id: "leads", label: "Leads", icon: Users },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "ai-assistant", label: "AI Assistant", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

function AppWindowFrame({
  route,
  label,
  activeNav,
  showSidebar = false,
  children,
  className,
}: {
  route: string;
  label?: string;
  activeNav?: (typeof APP_NAV)[number]["id"];
  showSidebar?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "lp-frame-sheen overflow-hidden rounded-xl border border-border bg-card text-left",
        className
      )}
    >
      {/* Restrained window bar */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/70 px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
          </div>
          <span className="ml-1.5 truncate font-mono text-[11px] text-muted-foreground">
            leadpilot{route}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[10px] tracking-[0.04em] text-muted-foreground">
          {label ?? "Sample data"}
        </span>
      </div>

      {showSidebar ? (
        <div className="flex min-w-0 bg-background">
          {/* Desktop app sidebar mirroring AppSidebar */}
          <aside className="hidden w-48 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
            <div className="flex h-12 items-center gap-2 border-b border-sidebar-border px-3.5">
              <span className="flex size-6 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                <ShieldCheck className="size-3.5" />
              </span>
              <span className="text-xs font-semibold tracking-tight text-sidebar-foreground">
                LeadPilot
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-0.5 p-2.5">
              {APP_NAV.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeNav;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs",
                      active
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground ring-1 ring-sidebar-border"
                        : "text-muted-foreground"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-sidebar-border p-2.5">
              <div className="rounded-lg bg-sidebar-accent/40 px-2.5 py-2">
                <p className="truncate text-[11px] font-medium text-sidebar-foreground">
                  Institute Operator
                </p>
                <p className="truncate font-mono text-[10px] text-muted-foreground">
                  operator@example.com
                </p>
              </div>
            </div>
          </aside>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      ) : (
        <div className="min-w-0 bg-background">{children}</div>
      )}
    </div>
  );
}

export function DashboardPreview({ className }: { className?: string } = {}) {
  const counts = useMemo(() => {
    const byStatus: Record<LeadStatus, number> = {
      NEW: 0,
      CONTACTED: 0,
      INTERESTED: 0,
      FOLLOW_UP: 0,
      CONVERTED: 0,
      LOST: 0,
    };
    for (const lead of SAMPLE_LEADS) {
      byStatus[lead.status] += 1;
    }
    return byStatus;
  }, []);

  const overdueCount = SAMPLE_FOLLOWUPS.filter((f) => f.bucket === "overdue").length;
  const todayCount = SAMPLE_FOLLOWUPS.filter((f) => f.bucket === "today").length;
  const upcomingCount = SAMPLE_FOLLOWUPS.filter((f) => f.bucket === "upcoming").length;
  const pendingCount = overdueCount + todayCount + upcomingCount;
  const totalActive = SAMPLE_LEADS.length;

  const kpis = [
    { label: "Total leads", value: totalActive, meta: `${SAMPLE_ARCHIVED_COUNT} archived` },
    { label: "New leads", value: counts.NEW, meta: "Awaiting contact" },
    { label: "Interested", value: counts.INTERESTED, meta: "Active prospects" },
    { label: "Pending follow-ups", value: pendingCount, meta: `${overdueCount} overdue · ${todayCount} today` },
    { label: "Converted", value: counts.CONVERTED, meta: "Admitted students" },
    { label: "Lost", value: counts.LOST, meta: "Closed enquiries" },
    { label: "Upcoming", value: upcomingCount, meta: "After today" },
  ];

  const attentionItems = SAMPLE_FOLLOWUPS.filter(
    (f) => f.bucket === "overdue" || f.bucket === "today"
  );

  return (
    <AppWindowFrame
      route="/dashboard"
      activeNav="dashboard"
      showSidebar
      label="Sample workspace data"
      className={className}
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        {/* Inner header mirroring DashboardClient */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Dashboard
            </p>
            <p className="text-xs text-muted-foreground">
              Current pipeline state and follow-up queue (Asia/Kolkata)
            </p>
          </div>
          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-[11px] font-medium text-foreground">
              <RefreshCw className="size-3" />
              Refresh
            </span>
            <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-medium text-primary-foreground">
              <CalendarClock className="size-3" />
              Follow-ups
            </span>
          </div>
        </div>

        {/* 7 operational KPI cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="flex flex-col justify-between rounded-lg border border-border bg-card p-3"
            >
              <span className="truncate text-[11px] text-muted-foreground">
                {kpi.label}
              </span>
              <span className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-foreground sm:text-xl">
                {kpi.value}
              </span>
              <span className="mt-0.5 truncate text-[10px] text-muted-foreground">
                {kpi.meta}
              </span>
            </div>
          ))}
        </div>

        {/* Main 12-col operational view */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            {/* Pipeline distribution */}
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-foreground sm:text-sm">
                    Pipeline status
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Distribution across {totalActive} active leads
                  </p>
                </div>
                <span className="font-mono text-[10px] text-primary">
                  6 stages
                </span>
              </div>

              <div
                className="mt-3.5 flex h-2 w-full overflow-hidden rounded-full bg-muted"
                aria-label="Pipeline stage distribution bar"
              >
                {PIPELINE_SEGMENTS.map((seg) => {
                  const pct = (counts[seg.status] / totalActive) * 100;
                  return (
                    <div
                      key={seg.status}
                      style={{ width: `${pct}%` }}
                      className={cn("h-full first:rounded-l-full last:rounded-r-full", seg.barClass)}
                    />
                  );
                })}
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                {PIPELINE_SEGMENTS.map((seg) => {
                  const count = counts[seg.status];
                  const pct = Math.round((count / totalActive) * 100);
                  return (
                    <div
                      key={seg.status}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                        <span className={cn("size-2 shrink-0 rounded-full", seg.dotClass)} />
                        <span className="truncate">{seg.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-foreground">
                        {count}{" "}
                        <span className="text-[10px] text-muted-foreground">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent activity */}
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs font-semibold text-foreground sm:text-sm">
                Recent activity
              </p>
              <p className="text-[11px] text-muted-foreground">
                Latest lead updates and follow-up actions
              </p>
              <div className="mt-3 divide-y divide-border">
                {RECENT_ACTIVITY_FEED.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.leadName}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {item.eventLabel}: {item.description}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                      {item.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right follow-up queue */}
          <div className="rounded-lg border border-border bg-card p-4 lg:col-span-5">
            <p className="text-xs font-semibold text-foreground sm:text-sm">
              Follow-up queue
            </p>
            <p className="text-[11px] text-muted-foreground">
              Overdue, due-today, and upcoming callbacks
            </p>

            <div className="mt-3 grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-background">
              <div className="p-2.5">
                <p className="text-[10px] text-muted-foreground">Overdue</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-status-danger-fg">
                  {overdueCount}
                </p>
              </div>
              <div className="p-2.5">
                <p className="text-[10px] text-muted-foreground">Due today</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-status-warning-fg">
                  {todayCount}
                </p>
              </div>
              <div className="p-2.5">
                <p className="text-[10px] text-muted-foreground">Upcoming</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-foreground">
                  {upcomingCount}
                </p>
              </div>
            </div>

            <div className="mt-3 divide-y divide-border">
              {attentionItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1.5 py-3 first:pt-2 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-foreground">
                      {item.leadName}
                    </span>
                    <FollowUpStatusBadge
                      status={item.status}
                      className="text-[10px]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <CommunicationMethodBadge
                        method={item.method}
                        className="text-[10px]"
                      />
                      <span className="truncate text-[11px] text-muted-foreground">
                        {item.course}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                      {item.whenLabel}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppWindowFrame>
  );
}

const LEAD_FILTERS: { id: "ALL" | LeadStatus; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "NEW", label: "New" },
  { id: "INTERESTED", label: "Interested" },
  { id: "FOLLOW_UP", label: "Follow-up" },
  { id: "CONVERTED", label: "Converted" },
  { id: "LOST", label: "Lost" },
];

export function LeadsDirectoryPreview() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | LeadStatus>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_LEADS.filter((lead) => {
      if (statusFilter !== "ALL" && lead.status !== statusFilter) return false;
      if (!q) return true;
      return (
        lead.fullName.toLowerCase().includes(q) ||
        lead.mobile.toLowerCase().includes(q) ||
        lead.course.toLowerCase().includes(q) ||
        lead.source.toLowerCase().includes(q)
      );
    }).slice(0, 7);
  }, [query, statusFilter]);

  return (
    <AppWindowFrame
      route="/leads"
      activeNav="leads"
      showSidebar
      label="Interactive · Sample data"
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Leads
            </p>
            <p className="text-xs text-muted-foreground">
              Search, filter, deduplicate by mobile, and manage lifecycle statuses.
            </p>
          </div>
          <span className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground">
            + Add lead
          </span>
        </div>

        {/* Interactive search & status chips */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter name, mobile, course…"
              aria-label="Filter sample leads"
              className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter sample leads by status"
            className="flex flex-wrap items-center gap-1"
          >
            {LEAD_FILTERS.map((f) => {
              const active = statusFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(f.id)}
                  className={cn(
                    "h-8 rounded-lg px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Responsive table */}
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[620px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-secondary/50 text-[11px] font-medium text-muted-foreground">
                <th className="px-3.5 py-2.5">Student</th>
                <th className="px-3.5 py-2.5">Course &amp; Source</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Priority</th>
                <th className="px-3.5 py-2.5">Next follow-up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length > 0 ? (
                filtered.map((lead) => (
                  <tr
                    key={lead.id}
                    className="transition-colors hover:bg-accent/40"
                  >
                    <td className="px-3.5 py-2.5">
                      <p className="font-medium text-foreground">
                        {lead.fullName}
                      </p>
                      <p className="font-mono text-[10px] tabular-nums text-muted-foreground">
                        {lead.mobile}
                      </p>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <p className="text-foreground">{lead.course}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {lead.source}
                      </p>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <LeadStatusBadge status={lead.status} />
                    </td>
                    <td className="px-3.5 py-2.5">
                      <PriorityBadge priority={lead.priority} />
                    </td>
                    <td className="px-3.5 py-2.5">
                      {lead.nextFollowUp && lead.nextFollowUpStatus ? (
                        <div className="flex items-center gap-2">
                          <FollowUpStatusBadge
                            status={lead.nextFollowUpStatus}
                            className="text-[10px]"
                          />
                          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                            {lead.nextFollowUp}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          None
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-xs text-muted-foreground"
                  >
                    No sample leads match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppWindowFrame>
  );
}

const FOLLOWUP_TABS: { id: "overdue" | "today" | "upcoming" | "completed"; label: string }[] = [
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
];

export function FollowUpsPreview() {
  const [bucket, setBucket] = useState<"overdue" | "today" | "upcoming" | "completed">("overdue");

  const items = useMemo(
    () => SAMPLE_FOLLOWUPS.filter((item) => item.bucket === bucket),
    [bucket]
  );

  return (
    <AppWindowFrame route="/follow-ups" label="Interactive · Sample data">
      <div className="flex flex-col gap-3.5 p-4">
        <div
          role="tablist"
          aria-label="Follow-up queue views"
          className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-secondary/60 p-1"
        >
          {FOLLOWUP_TABS.map((tab) => {
            const count = SAMPLE_FOLLOWUPS.filter((f) => f.bucket === tab.id).length;
            const active = bucket === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setBucket(tab.id)}
                className={cn(
                  "flex min-h-8 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card text-foreground ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={bucket}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="flex flex-col gap-2.5"
          >
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {item.leadName}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {item.course}
                    </p>
                  </div>
                  <FollowUpStatusBadge status={item.status} className="text-[10px]" />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CommunicationMethodBadge method={item.method} className="text-[10px]" />
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {item.whenLabel}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-foreground">
                  {item.purpose}
                </p>

                {item.outcome ? (
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] text-status-success-fg">
                    <Check className="size-3" />
                    Outcome: {item.outcome}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5 text-[11px]">
                    <span className="rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground">
                      Complete
                    </span>
                    <span className="rounded-md border border-border bg-background px-2.5 py-1 text-foreground">
                      Reschedule
                    </span>
                    <span className="rounded-md border border-border bg-background px-2.5 py-1 text-muted-foreground">
                      Cancel
                    </span>
                  </div>
                )}
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </AppWindowFrame>
  );
}

export function ActivityTimelinePreview() {
  return (
    <AppWindowFrame route="/leads/[id]" label="Append-only · Sample data">
      <div className="flex flex-col gap-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground sm:text-sm">
              Aarav Sharma
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              JEE Main &amp; Advanced Integrated · Website Enquiry
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <LeadStatusBadge status="INTERESTED" />
            <PriorityBadge priority="HIGH" />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              Activity timeline
            </p>
            <span className="font-mono text-[10px] text-muted-foreground">
              No PATCH / DELETE
            </span>
          </div>

          <ol className="relative flex flex-col gap-3.5 pl-4 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-border">
            {SAMPLE_TIMELINE.map((entry, idx) => (
              <li key={entry.id} className="relative flex flex-col gap-1">
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1.5 -left-4 size-2.5 rounded-full border-2 border-card",
                    idx === 0 ? "bg-primary" : "bg-muted-foreground/50"
                  )}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {entry.method ? (
                      <CommunicationMethodBadge
                        method={entry.method}
                        className="text-[10px]"
                      />
                    ) : null}
                    <span className="text-[11px] font-medium text-foreground">
                      {entry.eventLabel}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      by {entry.actor}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {entry.timestamp}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {entry.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </AppWindowFrame>
  );
}

const REPORT_PERIODS: { id: ReportPeriodKey; label: string }[] = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "all", label: "All time" },
];

export function ReportsPreview() {
  const [period, setPeriod] = useState<ReportPeriodKey>("7d");
  const report = useMemo(() => computeSampleReport(period), [period]);
  const maxTrend = Math.max(1, ...report.trend.map((d) => d.count));
  const maxSource = Math.max(1, ...report.sources.map((s) => s.total));
  const maxCourse = Math.max(1, ...report.courses.map((c) => c.total));

  return (
    <AppWindowFrame
      route="/reports"
      activeNav="reports"
      showSidebar
      label="Interactive · Sample data"
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Reports &amp; Analytics
            </p>
            <p className="text-xs text-muted-foreground">
              Period-bounded conversion rates, daily trends, and source performance
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Reporting period"
            className="flex items-center gap-1 rounded-lg border border-border bg-secondary/60 p-1"
          >
            {REPORT_PERIODS.map((p) => {
              const active = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPeriod(p.id)}
                  className={cn(
                    "h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-card text-foreground ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 period KPI cards */}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-card p-3.5">
            <p className="text-[11px] text-muted-foreground">Leads generated</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
              {report.leadsGenerated}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              Selected period
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3.5">
            <p className="text-[11px] text-muted-foreground">Admissions</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
              {report.admissions}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {report.periodConversionRate}% period rate
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3.5">
            <p className="text-[11px] text-muted-foreground">Overall conversion</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
              {report.overallConversionRate}%
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {report.totalConverted} of {report.totalActive} · {report.winRate}% win
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3.5">
            <p className="text-[11px] text-muted-foreground">Loss rate</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
              {report.lossRate}%
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {report.totalLost} lost · {report.totalActive - report.totalConverted - report.totalLost} open
            </p>
          </div>
        </div>

        {/* Daily trend bars */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              Lead generation trend
            </p>
            <span className="font-mono text-[10px] text-muted-foreground">
              Asia/Kolkata
            </span>
          </div>
          <div className="grid h-28 items-end gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${report.trend.length}, minmax(0, 1fr))` }}>
            {report.trend.map((bar) => {
              const heightPct = bar.count > 0 ? Math.max(14, Math.round((bar.count / maxTrend) * 100)) : 5;
              return (
                <div key={bar.label} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {bar.count}
                  </span>
                  <div className="flex w-full max-w-10 flex-1 items-end">
                    <motion.div
                      initial={false}
                      animate={{ height: `${heightPct}%` }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className={cn(
                        "w-full rounded-t-sm",
                        bar.count > 0 ? "lp-bar-gradient border-t border-primary/50" : "bg-muted"
                      )}
                    />
                  </div>
                  <span className="truncate font-mono text-[10px] text-muted-foreground">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Source & course breakdown */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="mb-3 text-xs font-semibold text-foreground">
              Lead-source analysis
            </p>
            <div className="flex flex-col gap-2.5">
              {report.sources.map((row) => (
                <div key={row.name} className="grid grid-cols-[minmax(0,1fr)_84px_56px] items-center gap-2 text-[11px]">
                  <span className="truncate text-foreground">{row.name}</span>
                  <div className="flex items-center gap-1.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        style={{ width: `${Math.max(8, Math.round((row.total / maxSource) * 100))}%` }}
                        className="h-full rounded-full bg-primary"
                      />
                    </div>
                    <span className="w-3 text-right font-mono tabular-nums text-foreground">
                      {row.total}
                    </span>
                  </div>
                  <span className="text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                    {row.rate}% ({row.converted})
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <p className="mb-3 text-xs font-semibold text-foreground">
              Course conversion breakdown
            </p>
            <div className="flex flex-col gap-2.5">
              {report.courses.map((row) => (
                <div key={row.name} className="grid grid-cols-[minmax(0,1fr)_84px_56px] items-center gap-2 text-[11px]">
                  <span className="truncate text-foreground">{row.name}</span>
                  <div className="flex items-center gap-1.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        style={{ width: `${Math.max(8, Math.round((row.total / maxCourse) * 100))}%` }}
                        className="h-full rounded-full bg-primary"
                      />
                    </div>
                    <span className="w-3 text-right font-mono tabular-nums text-foreground">
                      {row.total}
                    </span>
                  </div>
                  <span className="text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                    {row.rate}% ({row.converted})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppWindowFrame>
  );
}
