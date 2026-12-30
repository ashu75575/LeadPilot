"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  Loader2,
  Pencil,
  ShieldCheck,
  X,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import {
  approveAiProposal,
  createAiProposal,
  rejectAiProposal,
  type AiActionProposal,
} from "@/lib/ai-api";

const STATUS_BADGE_VARIANT: Record<
  AiActionProposal["status"],
  "default" | "secondary" | "destructive" | "outline"
> = {
  pending: "outline",
  executing: "secondary",
  executed: "default",
  rejected: "secondary",
  expired: "outline",
  failed: "destructive",
};

const METHOD_OPTIONS = ["CALL", "WHATSAPP", "EMAIL", "MEETING"] as const;
const STATUS_OPTIONS = ["NEW", "CONTACTED", "INTERESTED", "FOLLOW_UP"] as const;

function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function toOffsetIso(localValue: string): string | null {
  if (!localValue) return null;
  const dt = new Date(localValue);
  if (Number.isNaN(dt.getTime())) return null;
  const offsetMin = -dt.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const absMin = Math.abs(offsetMin);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}:00${sign}${pad(Math.floor(absMin / 60))}:${pad(absMin % 60)}`;
}

export function ActionProposalCard({
  initialProposal,
  onUpdated,
}: {
  initialProposal: AiActionProposal;
  onUpdated?: (updated: AiActionProposal) => void;
}) {
  const [proposal, setProposal] = useState<AiActionProposal>(initialProposal);
  const [expiredByTimer, setExpiredByTimer] = useState(false);
  const [busy, setBusy] = useState<"approve" | "reject" | "save_edit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  // Edit-first draft fields (never written to CRM until Approve is clicked)
  const [editWhen, setEditWhen] = useState(() =>
    toLocalDateTimeInput(initialProposal.payload.scheduledAt)
  );
  const [editMethod, setEditMethod] = useState(
    initialProposal.payload.communicationMethod || "CALL"
  );
  const [editPurpose, setEditPurpose] = useState(
    initialProposal.payload.purpose || ""
  );
  const [editStatus, setEditStatus] = useState(
    initialProposal.payload.status || "FOLLOW_UP"
  );
  const [editReason, setEditReason] = useState(
    initialProposal.payload.reason || ""
  );

  useEffect(() => {
    if (proposal.status !== "pending") return;
    const msLeft = new Date(proposal.expiresAt).getTime() - Date.now();
    if (msLeft <= 0) {
      const id = setTimeout(() => setExpiredByTimer(true), 0);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => setExpiredByTimer(true), msLeft);
    return () => clearTimeout(id);
  }, [proposal.status, proposal.expiresAt]);

  const effectiveStatus =
    proposal.status === "pending" && expiredByTimer ? "expired" : proposal.status;
  const canAct = effectiveStatus === "pending" && !busy;

  async function handleApprove() {
    if (!canAct) return;
    setBusy("approve");
    setError(null);
    try {
      const updated = await approveAiProposal(proposal.id);
      setProposal(updated);
      setEditing(false);
      onUpdated?.(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Approval failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleReject() {
    if (!canAct) return;
    setBusy("reject");
    setError(null);
    try {
      const updated = await rejectAiProposal(proposal.id);
      setProposal(updated);
      setEditing(false);
      onUpdated?.(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Dismissal failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveEditAndApprove() {
    if (!canAct) return;
    setBusy("save_edit");
    setError(null);
    try {
      let newPayload: AiActionProposal["payload"];
      if (proposal.actionType === "CREATE_FOLLOW_UP") {
        const scheduledAt = toOffsetIso(editWhen);
        if (!scheduledAt) {
          setError("Choose a valid date and time before approving.");
          setBusy(null);
          return;
        }
        if (editPurpose.trim().length < 3) {
          setError("Enter a brief follow-up purpose (at least 3 characters).");
          setBusy(null);
          return;
        }
        newPayload = {
          leadId: proposal.leadId,
          scheduledAt,
          communicationMethod: editMethod,
          purpose: editPurpose.trim(),
        };
      } else {
        newPayload = {
          leadId: proposal.leadId,
          status: editStatus,
          reason: editReason.trim(),
        };
      }

      // Uses the existing /api/v1/ai/proposals flow exclusively:
      // create replacement pending proposal -> reject old proposal -> approve replacement
      const replacement = await createAiProposal({
        actionType: proposal.actionType,
        conversationId: proposal.conversationId,
        payload: newPayload,
      });
      await rejectAiProposal(proposal.id).catch(() => {});
      const executed = await approveAiProposal(replacement.id);
      setProposal(executed);
      setEditing(false);
      onUpdated?.(executed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update and approve.");
    } finally {
      setBusy(null);
    }
  }

  const isFollowUp = proposal.actionType === "CREATE_FOLLOW_UP";

  return (
    <section
      aria-label={isFollowUp ? "Suggested follow-up action" : "Suggested status update"}
      className="w-full rounded-[12px] border border-[var(--ai-border-strong)] bg-[var(--ai-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {isFollowUp ? (
            <CalendarPlus className="size-4 shrink-0 text-[var(--ai-accent)]" strokeWidth={1.6} />
          ) : (
            <ShieldCheck className="size-4 shrink-0 text-[var(--ai-accent)]" strokeWidth={1.6} />
          )}
          <h3 className="text-[15px] font-medium text-[var(--ai-text)]">
            {isFollowUp ? "Suggested follow-up" : "Suggested status update"}
          </h3>
        </div>
        <Badge
          variant={STATUS_BADGE_VARIANT[effectiveStatus]}
          className={
            effectiveStatus === "executed"
              ? "border-transparent bg-[var(--ai-accent)] text-[var(--ai-accent-fg)]"
              : "border-[var(--ai-border-strong)] text-[var(--ai-muted)]"
          }
        >
          {effectiveStatus === "executed"
            ? "Approved"
            : effectiveStatus === "rejected"
              ? "Dismissed"
              : effectiveStatus.charAt(0).toUpperCase() + effectiveStatus.slice(1)}
        </Badge>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
        <Link
          href={`/leads/${proposal.leadId}`}
          className="font-medium text-[var(--ai-accent)] underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
        >
          {proposal.leadName}
        </Link>
        {proposal.courseName ? (
          <span className="text-[var(--ai-muted)]">· {proposal.courseName}</span>
        ) : null}
      </div>

      {!editing ? (
        isFollowUp ? (
          <dl className="mt-3 grid gap-2 rounded-[10px] border border-[var(--ai-border)] bg-[var(--ai-bg)] p-3 text-[14px] sm:grid-cols-2">
            <div>
              <dt className="text-[12px] text-[var(--ai-muted)]">When</dt>
              <dd className="font-medium tabular-nums text-[var(--ai-text)]">
                {proposal.payload.scheduledAt
                  ? new Date(proposal.payload.scheduledAt).toLocaleString()
                  : "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--ai-muted)]">Method</dt>
              <dd className="font-medium text-[var(--ai-text)]">
                {proposal.payload.communicationMethod || "Not set"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[12px] text-[var(--ai-muted)]">Purpose</dt>
              <dd className="text-[var(--ai-text)]">
                {proposal.payload.purpose || "Not set"}
              </dd>
            </div>
          </dl>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--ai-border)] bg-[var(--ai-bg)] p-3 text-[14px]">
            <Badge variant="outline" className="border-[var(--ai-border-strong)]">
              {proposal.originalValues?.status || "Unknown"}
            </Badge>
            <ArrowRight className="size-3.5 text-[var(--ai-muted)]" />
            <Badge className="bg-[var(--ai-accent)] text-[var(--ai-accent-fg)]">
              {proposal.payload.status || "Unknown"}
            </Badge>
            {proposal.payload.reason ? (
              <p className="w-full pt-1 text-[13px] text-[var(--ai-muted)]">
                Reason: {proposal.payload.reason}
              </p>
            ) : null}
          </div>
        )
      ) : (
        <div className="mt-3 flex flex-col gap-3 rounded-[10px] border border-[var(--ai-border)] bg-[var(--ai-bg)] p-3.5">
          {isFollowUp ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`prop-when-${proposal.id}`} className="text-[13px] text-[var(--ai-muted)]">
                    Date and time
                  </Label>
                  <Input
                    id={`prop-when-${proposal.id}`}
                    type="datetime-local"
                    value={editWhen}
                    onChange={(e) => setEditWhen(e.target.value)}
                    className="min-h-[44px] rounded-[8px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)] text-[var(--ai-text)]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`prop-method-${proposal.id}`} className="text-[13px] text-[var(--ai-muted)]">
                    Method
                  </Label>
                  <Select value={editMethod} onValueChange={(v) => v && setEditMethod(v)}>
                    <SelectTrigger
                      id={`prop-method-${proposal.id}`}
                      className="min-h-[44px] w-full rounded-[8px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)] text-[var(--ai-text)]"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {METHOD_OPTIONS.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`prop-purpose-${proposal.id}`} className="text-[13px] text-[var(--ai-muted)]">
                  Purpose
                </Label>
                <Input
                  id={`prop-purpose-${proposal.id}`}
                  value={editPurpose}
                  onChange={(e) => setEditPurpose(e.target.value)}
                  className="min-h-[44px] rounded-[8px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)] text-[var(--ai-text)]"
                />
              </div>
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`prop-status-${proposal.id}`} className="text-[13px] text-[var(--ai-muted)]">
                  New status
                </Label>
                <Select value={editStatus} onValueChange={(v) => v && setEditStatus(v)}>
                  <SelectTrigger
                    id={`prop-status-${proposal.id}`}
                    className="min-h-[44px] w-full rounded-[8px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)] text-[var(--ai-text)]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`prop-reason-${proposal.id}`} className="text-[13px] text-[var(--ai-muted)]">
                  Reason
                </Label>
                <Input
                  id={`prop-reason-${proposal.id}`}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="min-h-[44px] rounded-[8px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)] text-[var(--ai-text)]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {error ? (
        <Alert variant="destructive" className="mt-3 py-2">
          <AlertDescription className="text-[13px]">{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-center gap-1.5 text-[13px] text-[var(--ai-muted)]">
          <Clock className="size-3.5 shrink-0" />
          {effectiveStatus === "pending"
            ? `Nothing is saved until you approve · Expires ${new Date(proposal.expiresAt).toLocaleTimeString()}`
            : effectiveStatus === "executed"
              ? "Saved to LeadPilot"
              : effectiveStatus === "rejected"
                ? "Dismissed without changing records"
                : `Status: ${effectiveStatus}`}
        </span>

        {effectiveStatus === "pending" ? (
          <div className="flex flex-wrap items-center gap-2">
            {editing ? (
              <>
                <Button
                  type="button"
                  disabled={!canAct}
                  onClick={handleSaveEditAndApprove}
                  className="min-h-[44px] rounded-[8px] bg-[var(--ai-accent)] px-4 text-[14px] font-medium text-[var(--ai-accent-fg)] hover:bg-[var(--ai-accent-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                >
                  {busy === "save_edit" ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Check className="mr-1.5 size-4" />
                  )}
                  {isFollowUp ? "Approve follow-up" : "Approve update"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                  className="min-h-[44px] rounded-[8px] border-[var(--ai-border-strong)] px-4 text-[14px] text-[var(--ai-text)]"
                >
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  disabled={!canAct}
                  onClick={handleApprove}
                  className="min-h-[44px] rounded-[8px] bg-[var(--ai-accent)] px-4 text-[14px] font-medium text-[var(--ai-accent-fg)] hover:bg-[var(--ai-accent-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                >
                  {busy === "approve" ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Check className="mr-1.5 size-4" />
                  )}
                  {isFollowUp ? "Approve follow-up" : "Approve update"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!canAct}
                  onClick={() => {
                    setEditing(true);
                    setError(null);
                  }}
                  className="min-h-[44px] rounded-[8px] border-[var(--ai-border-strong)] px-4 text-[14px] text-[var(--ai-text)]"
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit first
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!canAct}
                  onClick={handleReject}
                  className="min-h-[44px] rounded-[8px] px-4 text-[14px] text-[var(--ai-muted)] hover:text-[var(--ai-text)]"
                >
                  {busy === "reject" ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <X className="mr-1.5 size-3.5" />
                  )}
                  Dismiss
                </Button>
              </>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
