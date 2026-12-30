"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import {
  fetchLeadActivities,
  fetchLeadById,
  type ActivityItem,
  type LeadSummary,
} from "@/lib/followups-api";
import type { AiStructuredLead } from "@/lib/ai-api";

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "Unknown date";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "Unknown date";
  return dt.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatActivityType(type: string): string {
  return type
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function EvidencePanelContent({
  lead,
  onNavigate,
}: {
  lead: AiStructuredLead;
  onNavigate?: () => void;
}) {
  return <EvidencePanelBody key={lead.id} lead={lead} onNavigate={onNavigate} />;
}

function EvidencePanelBody({
  lead,
  onNavigate,
}: {
  lead: AiStructuredLead;
  onNavigate?: () => void;
}) {
  const [detail, setDetail] = useState<LeadSummary | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      fetchLeadById(lead.id),
      fetchLeadActivities(lead.id, { page: 1, limit: 15, order: "desc" }),
    ])
      .then(([leadData, actRes]) => {
        if (!active) return;
        setDetail(leadData);
        setActivities(actRes.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load record evidence."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lead.id, reloadTick]);

  const isLost = (detail?.status ?? lead.status) === "LOST";
  const isArchived = Boolean(detail?.isArchived ?? lead.isArchived);
  const lossReason = detail?.loss?.reason?.trim() || lead.lossReason?.trim() || null;
  const lossRemarks =
    detail?.loss?.remarks?.trim() || lead.lossRemarks?.trim() || null;
  const effectiveLostAt = detail?.lostAt ?? lead.lostAt ?? null;
  const courseName = detail?.course?.nameSnapshot || lead.courseName;
  const sourceName = detail?.source?.nameSnapshot || lead.sourceName;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--ai-border)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-[16px] font-medium leading-snug text-[var(--ai-text)]">
            {detail?.student?.fullName || lead.fullName}
          </h2>
          {isArchived ? (
            <Badge
              variant="outline"
              className="border-[var(--ai-border-strong)] text-[12px] text-[var(--ai-muted)]"
            >
              Archived
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] text-[var(--ai-muted)]">
          {[courseName, sourceName].filter(Boolean).join(" · ") || "Lead record"}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {detail?.status || lead.status ? (
            <Badge
              variant="outline"
              className="border-[var(--ai-border-strong)] text-[12px] text-[var(--ai-text)]"
            >
              {detail?.status || lead.status}
            </Badge>
          ) : null}
          {detail?.priority || lead.priority ? (
            <Badge
              variant="outline"
              className="border-[var(--ai-border)] text-[12px] text-[var(--ai-muted)]"
            >
              {detail?.priority || lead.priority} priority
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {isLost ? (
          <section
            aria-label="Loss note"
            className="mb-5 rounded-[10px] border border-[var(--ai-amber-border)] bg-[var(--ai-amber-bg)] p-3"
          >
            <h3 className="text-[13px] font-medium text-[var(--ai-amber)]">
              Loss note
            </h3>
            <p className="mt-1 text-[14px] font-medium text-[var(--ai-text)]">
              {lossReason || "No reason recorded"}
            </p>
            {lossRemarks ? (
              <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ai-muted)]">
                {lossRemarks}
              </p>
            ) : null}
            <p className="mt-2 text-[12px] tabular-nums text-[var(--ai-muted)]">
              {effectiveLostAt
                ? `Marked lost ${formatShortDate(effectiveLostAt)}${
                    lead.lossDateSource === "activity" ? " (from activity log)" : ""
                  }`
                : "Loss date unknown"}
            </p>
          </section>
        ) : null}

        <section aria-label="Activity timeline">
          <h3 className="text-[13px] font-medium text-[var(--ai-muted)]">
            Activity timeline
          </h3>

          {loading ? (
            <div className="mt-3 flex items-center gap-2 text-[13px] text-[var(--ai-muted)]">
              <Loader2 className="size-4 animate-spin" />
              Loading activity…
            </div>
          ) : error ? (
            <div className="mt-3 rounded-[10px] border border-[var(--ai-border-strong)] bg-[var(--ai-surface)] p-3">
              <div className="flex items-start gap-2 text-[13px] text-[var(--ai-text)]">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <span>{error}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setReloadTick((n) => n + 1);
                }}
                className="mt-3 min-h-[44px] w-full rounded-[8px] border-[var(--ai-border-strong)] text-[14px]"
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Retry
              </Button>
            </div>
          ) : activities.length === 0 ? (
            <p className="mt-3 text-[13px] text-[var(--ai-muted)]">
              No activities recorded for this lead yet.
            </p>
          ) : (
            <ol className="mt-3 flex flex-col gap-3">
              {activities.map((item) => (
                <li
                  key={item.id}
                  className="rounded-[10px] border border-[var(--ai-border)] bg-[var(--ai-surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--ai-muted)]">
                    <span className="font-medium text-[var(--ai-text)]">
                      {formatActivityType(item.type)}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatShortDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ai-muted)]">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="border-t border-[var(--ai-border)] p-4">
        <Button
          nativeButton={false}
          render={
            <Link
              href={`/leads/${lead.id}`}
              onClick={onNavigate}
            />
          }
          className="min-h-[44px] w-full rounded-[8px] bg-[var(--ai-accent)] text-[14px] font-medium text-[var(--ai-accent-fg)] hover:bg-[var(--ai-accent-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
        >
          Open full record
          <ArrowUpRight className="ml-1.5 size-4" />
        </Button>
      </div>
    </div>
  );
}
