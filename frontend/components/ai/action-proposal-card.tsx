"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import {
  approveAiProposal,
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

export function ActionProposalCard({
  initialProposal,
  onUpdated,
}: {
  initialProposal: AiActionProposal;
  onUpdated?: (updated: AiActionProposal) => void;
}) {
  const [proposal, setProposal] = useState<AiActionProposal>(initialProposal);
  const [expiredByTimer, setExpiredByTimer] = useState(false);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      onUpdated?.(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Rejection failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="w-full max-w-[95%] border-primary/30 shadow-none sm:max-w-[85%]">
      <CardHeader className="flex flex-row items-start justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          {proposal.actionType === "CREATE_FOLLOW_UP" ? (
            <CalendarPlus className="size-4 text-primary" />
          ) : (
            <ShieldCheck className="size-4 text-primary" />
          )}
          <CardTitle className="text-xs font-semibold">
            {proposal.actionType === "CREATE_FOLLOW_UP"
              ? "Proposed: Schedule Follow-up"
              : "Proposed: Update Lead Status"}
          </CardTitle>
        </div>
        <Badge variant={STATUS_BADGE_VARIANT[effectiveStatus]} className="text-[10px]">
          {effectiveStatus}
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 px-3.5 pb-3 pt-0 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/leads/${proposal.leadId}`}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {proposal.leadName}
          </Link>
          {proposal.courseName ? (
            <span className="text-muted-foreground">· {proposal.courseName}</span>
          ) : null}
        </div>

        {proposal.actionType === "CREATE_FOLLOW_UP" ? (
          <div className="flex flex-col gap-1 rounded-md bg-muted/50 p-2">
            <div>
              <span className="text-muted-foreground">When: </span>
              <span className="font-medium">
                {proposal.payload.scheduledAt
                  ? new Date(proposal.payload.scheduledAt).toLocaleString()
                  : "—"}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Method: </span>
              <span className="font-medium">
                {proposal.payload.communicationMethod || "—"}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Purpose: </span>
              <span>{proposal.payload.purpose || "—"}</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted/50 p-2">
            <Badge variant="outline">{proposal.originalValues?.status || "—"}</Badge>
            <ArrowRight className="size-3.5 text-muted-foreground" />
            <Badge variant="default">{proposal.payload.status || "—"}</Badge>
            {proposal.payload.reason ? (
              <p className="w-full pt-1 text-muted-foreground">
                Reason: {proposal.payload.reason}
              </p>
            ) : null}
          </div>
        )}

        {error ? (
          <Alert variant="destructive" className="py-2">
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="size-3" />
            {effectiveStatus === "pending"
              ? `Expires ${new Date(proposal.expiresAt).toLocaleTimeString()}`
              : effectiveStatus === "executed"
              ? "Executed"
              : `Status: ${effectiveStatus}`}
          </span>

          {effectiveStatus === "pending" ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canAct}
                onClick={handleReject}
              >
                {busy === "reject" ? (
                  <Loader2 className="mr-1 size-3 animate-spin" />
                ) : (
                  <X className="mr-1 size-3" />
                )}
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!canAct}
                onClick={handleApprove}
              >
                {busy === "approve" ? (
                  <Loader2 className="mr-1 size-3 animate-spin" />
                ) : (
                  <Check className="mr-1 size-3" />
                )}
                Approve
              </Button>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
