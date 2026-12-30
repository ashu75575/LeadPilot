"use client";

import Link from "next/link";
import { AlertTriangle, ArrowUpRight, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import type {
  AiActionProposal,
  AiStructuredLead,
  AiStructuredResponse,
} from "@/lib/ai-api";
import { ActionProposalCard } from "./action-proposal-card";

function formatDisplayDate(iso?: string | null): string {
  if (!iso) return "Date unavailable";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "Date unavailable";
  return dt.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function StructuredFindingView({
  structured,
  proposals = [],
  selectedLeadId,
  onSelectLead,
  onProposalUpdated,
}: {
  structured: AiStructuredResponse;
  proposals?: AiActionProposal[];
  selectedLeadId: string | null;
  onSelectLead: (lead: AiStructuredLead) => void;
  onProposalUpdated?: (updated: AiActionProposal) => void;
}) {
  const showLossColumns =
    structured.statusFilter === "LOST" ||
    structured.leads.some((l) => l.status === "LOST");

  return (
    <article className="flex flex-col gap-5">
      {/* 1. Server-built conclusion heading + brief interpretation */}
      <div className="flex flex-col gap-2">
        <h2 className="text-[26px] font-medium leading-[1.2] tracking-[-0.02em] text-[var(--ai-text)] [text-wrap:balance]">
          {structured.heading}
        </h2>
        {structured.finding ? (
          <p className="text-[15px] leading-relaxed text-[var(--ai-muted)]">
            {structured.finding}
          </p>
        ) : null}
      </div>

      {/* 3. Date range line + small sample / truncation / unknown-date notice */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-[var(--ai-muted)]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <CalendarDays className="size-4 shrink-0" strokeWidth={1.5} />
          Date range: {structured.dateRange.label}
          {structured.dateField === "lostAt"
            ? " (by loss date)"
            : structured.dateField === "createdAt"
              ? " (by created date)"
              : ""}
        </span>
        {structured.isTruncated ? (
          <span className="tabular-nums text-[var(--ai-text)]">
            Showing {structured.shownCount} of {structured.sampleSize}
          </span>
        ) : null}
        {structured.smallSampleWarning ? (
          <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--ai-amber-border)] bg-[var(--ai-amber-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--ai-amber)]">
            <AlertTriangle className="size-3.5 shrink-0" />
            Small sample ({structured.sampleSize}{" "}
            {structured.sampleSize === 1 ? "record" : "records"})
          </span>
        ) : null}
        {structured.excludedUnknownDateCount > 0 ? (
          <span className="tabular-nums text-[var(--ai-amber)]">
            {structured.excludedUnknownDateCount} with unknown loss date left out
          </span>
        ) : null}
      </div>

      {/* 4. One row per lead (no wide tables) */}
      {structured.leads.length === 0 ? (
        <div className="rounded-[12px] border border-[var(--ai-border)] bg-[var(--ai-surface)] p-5 text-[15px] text-[var(--ai-muted)]">
          No matching records in this date range.
        </div>
      ) : (
        <ul
          aria-label="Matching lead records"
          className="flex flex-col gap-2.5"
        >
          {structured.leads.map((lead) => {
            const isSelected = selectedLeadId === lead.id;
            const isLost = lead.status === "LOST";
            return (
              <li key={lead.id}>
                <div
                  className={cn(
                    "flex flex-col gap-3 rounded-[12px] border bg-[var(--ai-surface)] p-4 transition-colors sm:flex-row sm:items-start sm:justify-between",
                    isSelected
                      ? "border-[var(--ai-accent)]"
                      : "border-[var(--ai-border)] hover:border-[var(--ai-border-strong)]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectLead(lead)}
                    aria-pressed={isSelected}
                    className="min-w-0 flex-1 rounded-[8px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-medium text-[var(--ai-text)]">
                        {lead.fullName}
                      </span>
                      {lead.isArchived ? (
                        <Badge
                          variant="outline"
                          className="border-[var(--ai-border-strong)] text-[11px] font-normal text-[var(--ai-muted)]"
                        >
                          Archived
                        </Badge>
                      ) : null}
                      {lead.priority ? (
                        <span className="text-[12px] text-[var(--ai-muted)]">
                          {lead.priority} priority
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--ai-muted)]">
                      <span>{lead.courseName || "Unassigned course"}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lead.sourceName || "Unknown source"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Created {formatDisplayDate(lead.createdAt)}
                      </span>
                    </div>

                    {isLost || showLossColumns ? (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                        <span className="font-medium text-[var(--ai-amber)]">
                          {isLost
                            ? lead.lossReason || "No reason recorded"
                            : "Active"}
                        </span>
                        {isLost ? (
                          <span className="tabular-nums text-[var(--ai-muted)]">
                            {lead.lostAt
                              ? `Lost ${formatDisplayDate(lead.lostAt)}${
                                  lead.lossDateSource === "activity"
                                    ? " (activity)"
                                    : ""
                                }`
                              : "Loss date unknown"}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </button>

                  <div className="flex shrink-0 items-center sm:pl-3">
                    <Link
                      href={`/leads/${lead.id}`}
                      onClick={() => onSelectLead(lead)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-[8px] border border-[var(--ai-border-strong)] px-3 text-[13px] font-medium text-[var(--ai-text)] transition-colors hover:bg-[var(--ai-surface-raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                    >
                      View record
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* 5. Suggested action card(s) — strictly backed by /api/v1/ai/proposals */}
      {proposals.length > 0 ? (
        <div className="flex flex-col gap-3 pt-1">
          {proposals.map((prop) => (
            <ActionProposalCard
              key={prop.id}
              initialProposal={prop}
              onUpdated={onProposalUpdated}
            />
          ))}
        </div>
      ) : null}
    </article>
  );
}
