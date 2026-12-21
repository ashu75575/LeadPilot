"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  Check,
  Pencil,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  archiveLead,
  deleteLead,
  fetchFollowUps,
  fetchLeadActivities,
  fetchLeadById,
  restoreLead,
  type ActivityItem,
  type FollowUpItem,
  type LeadSummary,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateTimeInZone,
} from "@/lib/datetime";
import { PageHeader } from "@/components/shared/page-header";
import {
  CommunicationMethodBadge,
  FollowUpStatusBadge,
  LeadStatusBadge,
  PriorityBadge,
} from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { LeadStatusDialog } from "@/components/leads/lead-status-dialog";
import { ScheduleFollowUpDialog } from "@/components/followups/schedule-followup-dialog";
import { CompleteFollowUpDialog } from "@/components/followups/complete-followup-dialog";
import { RescheduleFollowUpDialog } from "@/components/followups/reschedule-followup-dialog";
import { CancelFollowUpDialog } from "@/components/followups/cancel-followup-dialog";
import { ActivityTimelineSection } from "@/components/followups/activity-timeline";
import { MessageGeneratorDialog } from "@/components/ai/message-generator-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

function formatInr(amount: number | null | undefined): string {
  if (typeof amount !== "number") return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function LeadDetailClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const leadId = params.id;

  const [lead, setLead] = useState<LeadSummary | null>(null);
  const [followUps, setFollowUps] = useState<FollowUpItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [timezone, setTimezone] = useState(DEFAULT_BUSINESS_TIMEZONE);

  const [loadingLead, setLoadingLead] = useState(true);
  const [loadingActivities, setLoadingActivities] = useState(true);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [leadRefreshNonce, setLeadRefreshNonce] = useState(0);
  const [activitiesRefreshNonce, setActivitiesRefreshNonce] = useState(0);
  const [activityOrder, setActivityOrder] = useState<"asc" | "desc">("desc");

  const [editLeadOpen, setEditLeadOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FollowUpItem | null>(null);
  const [completingItem, setCompletingItem] = useState<FollowUpItem | null>(
    null
  );
  const [reschedulingItem, setReschedulingItem] =
    useState<FollowUpItem | null>(null);
  const [cancellingItem, setCancellingItem] = useState<FollowUpItem | null>(
    null
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchLeadById(leadId),
      fetchFollowUps({
        view: "all",
        leadId,
        limit: 50,
        sort: "scheduledAt_desc",
      }),
    ])
      .then(([leadData, followUpData]) => {
        if (!active) return;
        setLead(leadData);
        setFollowUps(followUpData.items);
        setTimezone(followUpData.timezone || DEFAULT_BUSINESS_TIMEZONE);
        setLeadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLeadError(
          err instanceof Error ? err.message : "Unable to load lead details."
        );
      })
      .finally(() => {
        if (active) setLoadingLead(false);
      });

    return () => {
      active = false;
    };
  }, [leadId, leadRefreshNonce]);

  useEffect(() => {
    let active = true;
    fetchLeadActivities(leadId, {
      limit: 50,
      order: activityOrder,
    })
      .then((data) => {
        if (!active) return;
        setActivities(data.items);
        setActivitiesError(null);
      })
      .catch((err) => {
        if (!active) return;
        setActivitiesError(
          err instanceof Error
            ? err.message
            : "Unable to load activity timeline."
        );
      })
      .finally(() => {
        if (active) setLoadingActivities(false);
      });

    return () => {
      active = false;
    };
  }, [leadId, activityOrder, activitiesRefreshNonce]);

  const reloadLeadAndFollowUps = useCallback(() => {
    setLoadingLead(true);
    setLeadError(null);
    setLeadRefreshNonce((n) => n + 1);
  }, []);

  const reloadActivities = useCallback(() => {
    setLoadingActivities(true);
    setActivitiesError(null);
    setActivitiesRefreshNonce((n) => n + 1);
  }, []);

  function refreshAll(message?: string) {
    if (message) setFeedbackMessage(message);
    reloadLeadAndFollowUps();
    reloadActivities();
  }

  async function handleArchiveConfirm() {
    if (!lead) return;
    setActionLoading(true);
    try {
      await archiveLead(lead.id);
      setArchiveConfirmOpen(false);
      refreshAll("Lead archived. Follow-ups and history remain preserved.");
    } catch (err) {
      setLeadError(
        err instanceof ApiError ? err.message : "Unable to archive lead."
      );
      setArchiveConfirmOpen(false);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRestore() {
    if (!lead) return;
    setActionLoading(true);
    try {
      await restoreLead(lead.id);
      refreshAll("Lead restored to active enquiries.");
    } catch (err) {
      setLeadError(
        err instanceof ApiError ? err.message : "Unable to restore lead."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!lead) return;
    setActionLoading(true);
    try {
      await deleteLead(lead.id);
      router.replace("/leads");
    } catch (err) {
      setLeadError(
        err instanceof ApiError ? err.message : "Unable to delete lead."
      );
      setDeleteConfirmOpen(false);
      setActionLoading(false);
    }
  }

  if (loadingLead) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid gap-4 lg:grid-cols-5">
          <Skeleton className="h-80 w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-80 w-full rounded-xl lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (leadError || !lead) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{leadError || "Lead not found."}</AlertDescription>
        </Alert>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/leads" />}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to leads
          </Button>
          <Button variant="ghost" onClick={reloadLeadAndFollowUps}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/leads" />}
            className="-ml-2 text-muted-foreground"
          >
            <ArrowLeft data-icon="inline-start" />
            Back to leads
          </Button>
        </div>

        <PageHeader
          title={lead.student.fullName}
          description={`${lead.student.mobile} • ${lead.course.nameSnapshot} • Source: ${lead.source.nameSnapshot}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {lead.isArchived && <Badge variant="outline">Archived</Badge>}
              <LeadStatusBadge status={lead.status} />
              <PriorityBadge priority={lead.priority} />

              {!lead.isArchived && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditLeadOpen(true)}
                  >
                    <Pencil data-icon="inline-start" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setStatusDialogOpen(true)}
                  >
                    Update status
                  </Button>
                </>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMessageDialogOpen(true)}
              >
                <Sparkles data-icon="inline-start" />
                Draft message
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={!lead.isEligibleForFollowUp}
                onClick={() => {
                  setEditingItem(null);
                  setScheduleOpen(true);
                }}
              >
                <CalendarPlus data-icon="inline-start" />
                Schedule follow-up
              </Button>

              {lead.isArchived ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={actionLoading}
                  onClick={() => void handleRestore()}
                >
                  <ArchiveRestore data-icon="inline-start" />
                  Restore
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setArchiveConfirmOpen(true)}
                >
                  <Archive data-icon="inline-start" />
                  Archive
                </Button>
              )}

              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 data-icon="inline-start" />
                Delete
              </Button>
            </div>
          }
        />
      </div>

      {!lead.isEligibleForFollowUp && (
        <Alert>
          <AlertCircle />
          <AlertDescription>
            This lead is{" "}
            {lead.isArchived ? "archived" : `marked ${lead.status}`}. New
            active follow-ups cannot be scheduled unless the lead is{" "}
            {lead.isArchived ? "restored" : "explicitly reopened"}.
          </AlertDescription>
        </Alert>
      )}

      {feedbackMessage && (
        <Alert>
          <AlertDescription>{feedbackMessage}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Enquiry &amp; student profile
          </CardTitle>
          <CardDescription>
            Captured student details, guardian contacts, learning preferences,
            and outcome state.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Mobile</span>
            <span className="font-mono tabular-nums text-foreground">
              {lead.student.mobile}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              Alternate mobile
            </span>
            <span className="font-mono tabular-nums text-foreground">
              {lead.student.alternateMobile || "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Email</span>
            <span className="truncate text-foreground">
              {lead.student.email || "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Location</span>
            <span className="text-foreground">
              {lead.student.location || "—"}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              Education level
            </span>
            <span className="text-foreground">
              {lead.student.educationLevel || "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Guardian</span>
            <span className="text-foreground">
              {lead.student.guardian.name || lead.student.guardian.mobile
                ? `${lead.student.guardian.name ?? "Guardian"}${
                    lead.student.guardian.mobile
                      ? ` (${lead.student.guardian.mobile})`
                      : ""
                  }`
                : "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              Learning mode &amp; batch
            </span>
            <span className="text-foreground">
              {lead.learningPreference.mode || lead.learningPreference.preferredBatch
                ? `${lead.learningPreference.mode ?? "Unspecified"}${
                    lead.learningPreference.preferredBatch
                      ? ` • ${lead.learningPreference.preferredBatch}`
                      : ""
                  }`
                : "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              Expected budget
            </span>
            <span className="font-mono tabular-nums text-foreground">
              {formatInr(lead.expectedBudget)}
            </span>
          </div>

          {lead.remarks && (
            <div className="flex flex-col gap-0.5 sm:col-span-2 lg:col-span-4">
              <span className="text-xs text-muted-foreground">Remarks</span>
              <span className="text-foreground">{lead.remarks}</span>
            </div>
          )}

          {lead.status === "CONVERTED" && lead.admission && (
            <div className="flex flex-col gap-1 rounded-lg border border-status-success-border bg-status-success-bg/50 p-3 sm:col-span-2 lg:col-span-4">
              <span className="text-xs font-medium text-status-success-fg">
                Admission recorded
              </span>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-foreground">
                <span>
                  Enrolled course: {lead.admission.enrolledCourseName}
                </span>
                <span className="font-mono tabular-nums">
                  Admission date:{" "}
                  {lead.admission.admissionDate
                    ? formatDateTimeInZone(
                        lead.admission.admissionDate,
                        timezone
                      )
                    : "—"}
                </span>
                <span className="font-mono tabular-nums">
                  Final fee: {formatInr(lead.admission.finalFee)}
                </span>
              </div>
            </div>
          )}

          {lead.status === "LOST" && lead.loss && (
            <div className="flex flex-col gap-1 rounded-lg border border-status-danger-border bg-status-danger-bg/40 p-3 sm:col-span-2 lg:col-span-4">
              <span className="text-xs font-medium text-status-danger-fg">
                Opportunity closed (Lost)
              </span>
              <p className="text-xs text-foreground">
                Reason: {lead.loss.reason}
                {lead.loss.remarks ? ` — ${lead.loss.remarks}` : ""}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Lead follow-ups
              </CardTitle>
              <CardDescription>
                Scheduled, overdue, completed, and cancelled tasks for this
                student.
              </CardDescription>
              {lead.isEligibleForFollowUp && (
                <CardAction>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingItem(null);
                      setScheduleOpen(true);
                    }}
                  >
                    Add
                  </Button>
                </CardAction>
              )}
            </CardHeader>

            <CardContent>
              {followUps.length === 0 ? (
                <Empty className="border border-border py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarClock />
                    </EmptyMedia>
                    <EmptyTitle>No follow-ups scheduled</EmptyTitle>
                    <EmptyDescription>
                      Schedule a callback or meeting to keep this enquiry on
                      track.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="flex flex-col gap-3">
                  {followUps.map((item) => {
                    const isPending = item.status === "PENDING";
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-2.5 rounded-lg border border-border bg-background p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <FollowUpStatusBadge status={item.displayStatus} />
                          <CommunicationMethodBadge
                            method={item.communicationMethod}
                          />
                        </div>

                        <p className="font-mono text-xs tabular-nums text-muted-foreground">
                          {formatDateTimeInZone(item.scheduledAt, timezone)}
                        </p>

                        <p className="text-sm text-foreground">
                          {item.purpose}
                        </p>

                        {item.status === "COMPLETED" && item.outcome && (
                          <div className="rounded-md bg-muted/60 px-2.5 py-1.5 text-xs text-foreground">
                            <span className="font-medium">Outcome: </span>
                            {item.outcome}
                          </div>
                        )}

                        {item.status === "CANCELLED" &&
                          item.cancellationReason && (
                            <div className="rounded-md bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">
                                Reason:{" "}
                              </span>
                              {item.cancellationReason}
                            </div>
                          )}

                        {isPending && (
                          <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setCompletingItem(item)}
                            >
                              <Check data-icon="inline-start" />
                              Complete
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditingItem(item);
                                setScheduleOpen(true);
                              }}
                            >
                              <Pencil data-icon="inline-start" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setReschedulingItem(item)}
                            >
                              Reschedule
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setCancellingItem(item)}
                            >
                              <XCircle data-icon="inline-start" />
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <ActivityTimelineSection
            leadId={lead.id}
            activities={activities}
            loading={loadingActivities}
            errorMessage={activitiesError}
            timezone={timezone}
            order={activityOrder}
            onOrderChange={(nextOrder) => {
              if (nextOrder === activityOrder) return;
              setLoadingActivities(true);
              setActivityOrder(nextOrder);
            }}
            onRetry={reloadActivities}
            onActivityCreated={(created) =>
              setActivities((prev) =>
                activityOrder === "asc" ? [...prev, created] : [created, ...prev]
              )
            }
          />
        </div>
      </div>

      <LeadFormDialog
        open={editLeadOpen}
        onOpenChange={setEditLeadOpen}
        editingLead={lead}
        onSuccess={() => refreshAll("Lead details updated.")}
      />

      <LeadStatusDialog
        lead={lead}
        open={statusDialogOpen}
        onOpenChange={setStatusDialogOpen}
        onSuccess={(updated) =>
          refreshAll(`Lead status updated to ${updated.status}.`)
        }
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title="Archive lead"
        description={`Archive ${lead.student.fullName}? Archived leads are removed from active views while preserving all follow-ups and history.`}
        confirmLabel="Archive lead"
        loading={actionLoading}
        onConfirm={handleArchiveConfirm}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete lead permanently"
        description={`Permanently delete ${lead.student.fullName} and all associated follow-ups and activity records? This action cannot be undone.`}
        confirmLabel="Delete permanently"
        variant="destructive"
        loading={actionLoading}
        onConfirm={handleDeleteConfirm}
      />

      <ScheduleFollowUpDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        editingFollowUp={editingItem}
        preselectedLead={{
          id: lead.id,
          fullName: lead.student.fullName,
          mobile: lead.student.mobile,
        }}
        timezone={timezone}
        onSuccess={(_saved, mode) =>
          refreshAll(
            mode === "edit"
              ? "Follow-up details updated."
              : "Follow-up scheduled."
          )
        }
      />

      <CompleteFollowUpDialog
        followUp={completingItem}
        open={Boolean(completingItem)}
        onOpenChange={(open) => {
          if (!open) setCompletingItem(null);
        }}
        onSuccess={() => refreshAll("Follow-up marked as completed.")}
      />

      <RescheduleFollowUpDialog
        followUp={reschedulingItem}
        open={Boolean(reschedulingItem)}
        onOpenChange={(open) => {
          if (!open) setReschedulingItem(null);
        }}
        timezone={timezone}
        onSuccess={() =>
          refreshAll(
            "Follow-up rescheduled. Original record preserved in history."
          )
        }
      />

      <CancelFollowUpDialog
        followUp={cancellingItem}
        open={Boolean(cancellingItem)}
        onOpenChange={(open) => {
          if (!open) setCancellingItem(null);
        }}
        onSuccess={() => refreshAll("Follow-up cancelled.")}
      />

      <MessageGeneratorDialog
        open={messageDialogOpen}
        onOpenChange={setMessageDialogOpen}
        lead={{
          id: lead.id,
          fullName: lead.student.fullName,
          courseName: lead.course.nameSnapshot,
          status: lead.status,
        }}
      />
    </div>
  );
}
