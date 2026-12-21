"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CalendarClock,
  CalendarPlus,
  Check,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchFollowUps,
  type FollowUpCounts,
  type FollowUpItem,
  type FollowUpView,
  type PaginationMeta,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateTimeInZone,
} from "@/lib/datetime";
import { PageHeader } from "@/components/shared/page-header";
import {
  CommunicationMethodBadge,
  FollowUpStatusBadge,
  type CommunicationMethod,
} from "@/components/shared/status-badge";
import { ScheduleFollowUpDialog } from "@/components/followups/schedule-followup-dialog";
import { CompleteFollowUpDialog } from "@/components/followups/complete-followup-dialog";
import { RescheduleFollowUpDialog } from "@/components/followups/reschedule-followup-dialog";
import { CancelFollowUpDialog } from "@/components/followups/cancel-followup-dialog";
import { MessageGeneratorDialog } from "@/components/ai/message-generator-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const VIEW_TABS: Array<{ value: FollowUpView; label: string }> = [
  { value: "today", label: "Today" },
  { value: "overdue", label: "Overdue" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const EMPTY_COPY: Record<
  FollowUpView,
  { title: string; description: string }
> = {
  overdue: {
    title: "No overdue follow-ups",
    description:
      "All pending follow-ups are scheduled for later today or upcoming dates.",
  },
  today: {
    title: "Nothing scheduled for today",
    description:
      "Schedule a follow-up to plan today's student calls or meetings.",
  },
  upcoming: {
    title: "No upcoming follow-ups",
    description:
      "Future follow-ups scheduled beyond today will appear here.",
  },
  completed: {
    title: "No completed follow-ups yet",
    description:
      "Completed tasks and their recorded outcomes appear in this view.",
  },
  cancelled: {
    title: "No cancelled follow-ups",
    description:
      "Cancelled or rescheduled follow-up records are archived here.",
  },
  all: {
    title: "No follow-ups found",
    description: "Schedule your first follow-up for an active student lead.",
  },
};

function FollowUpsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [view, setView] = useState<FollowUpView>(() => {
    const param = searchParams.get("view");
    const valid: FollowUpView[] = [
      "overdue",
      "today",
      "upcoming",
      "completed",
      "cancelled",
      "all",
    ];
    return param && valid.includes(param as FollowUpView)
      ? (param as FollowUpView)
      : "today";
  });
  const [methodFilter, setMethodFilter] = useState<CommunicationMethod | "">(
    ""
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<FollowUpItem[]>([]);
  const [counts, setCounts] = useState<FollowUpCounts>({
    overdue: 0,
    today: 0,
    upcoming: 0,
    completed: 0,
    cancelled: 0,
  });
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [timezone, setTimezone] = useState(DEFAULT_BUSINESS_TIMEZONE);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [scheduleOpen, setScheduleOpen] = useState(
    () => searchParams.get("schedule") === "1"
  );
  const [refreshNonce, setRefreshNonce] = useState(0);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [editingItem, setEditingItem] = useState<FollowUpItem | null>(null);
  const [completingItem, setCompletingItem] = useState<FollowUpItem | null>(
    null
  );
  const [reschedulingItem, setReschedulingItem] =
    useState<FollowUpItem | null>(null);
  const [cancellingItem, setCancellingItem] = useState<FollowUpItem | null>(
    null
  );
  const [draftingItem, setDraftingItem] = useState<FollowUpItem | null>(null);

  useEffect(() => {
    if (searchParams.get("schedule") === "1") {
      router.replace("/follow-ups");
    }
  }, [searchParams, router]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  function handleSearchChange(nextValue: string) {
    setSearchInput(nextValue);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      const trimmed = nextValue.trim();
      if (trimmed !== debouncedSearch) {
        setLoading(true);
        setDebouncedSearch(trimmed);
        setPage(1);
      }
    }, 250);
  }

  useEffect(() => {
    let active = true;
    fetchFollowUps({
      view,
      method: methodFilter,
      search: debouncedSearch,
      page,
      limit: 20,
    })
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setCounts(data.counts);
        setPagination(data.pagination);
        setTimezone(data.timezone || DEFAULT_BUSINESS_TIMEZONE);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to load follow-ups."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [view, methodFilter, debouncedSearch, page, refreshNonce]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  const hasActiveFilters = useMemo(
    () => Boolean(debouncedSearch || methodFilter),
    [debouncedSearch, methodFilter]
  );

  function handleClearFilters() {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    if (!hasActiveFilters) return;
    setLoading(true);
    setSearchInput("");
    setDebouncedSearch("");
    setMethodFilter("");
    setPage(1);
  }

  function handleViewChange(nextView: string) {
    if (nextView === view) return;
    setLoading(true);
    setView(nextView as FollowUpView);
    setPage(1);
    setFeedbackMessage(null);
  }

  function openScheduleCreate() {
    setEditingItem(null);
    setScheduleOpen(true);
  }

  function openEdit(item: FollowUpItem) {
    setEditingItem(item);
    setScheduleOpen(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Follow-ups"
        description={`Schedule, track, and complete student communication tasks (${timezone}).`}
        actions={
          <Button type="button" onClick={openScheduleCreate}>
            <CalendarPlus data-icon="inline-start" />
            Schedule follow-up
          </Button>
        }
      />

      {feedbackMessage && (
        <Alert>
          <AlertDescription>{feedbackMessage}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-4">
        <Tabs value={view} onValueChange={handleViewChange}>
          <TabsList className="w-full flex-wrap justify-start gap-1 sm:w-fit">
            {VIEW_TABS.map((tab) => {
              const count = counts[tab.value as keyof FollowUpCounts] ?? 0;
              const isOverdueWithItems =
                tab.value === "overdue" && count > 0;
              return (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="h-9 flex-initial gap-2 px-3"
                >
                  <span>{tab.label}</span>
                  <Badge
                    variant={isOverdueWithItems ? "destructive" : "secondary"}
                    className="font-mono tabular-nums"
                  >
                    {count}
                  </Badge>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Search follow-ups by student or mobile"
                placeholder="Search student or mobile"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pr-8 pl-8"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <Select
              value={methodFilter || "ALL"}
              items={[
                { value: "ALL", label: "All methods" },
                { value: "CALL", label: "Call" },
                { value: "WHATSAPP", label: "WhatsApp" },
                { value: "EMAIL", label: "Email" },
                { value: "MEETING", label: "Meeting" },
              ]}
              onValueChange={(value) => {
                const next =
                  value === "ALL" || !value
                    ? ""
                    : (value as CommunicationMethod);
                if (next === methodFilter) return;
                setLoading(true);
                setMethodFilter(next);
                setPage(1);
              }}
            >
              <SelectTrigger
                aria-label="Filter by communication method"
                className="w-full sm:w-44"
              >
                <SelectValue placeholder="All methods" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All methods</SelectItem>
                  <SelectItem value="CALL">Call</SelectItem>
                  <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                  <SelectItem value="EMAIL">Email</SelectItem>
                  <SelectItem value="MEETING">Meeting</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear filters
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={triggerReload}
            disabled={loading}
          >
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="flex flex-col gap-3 py-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      ) : errorMessage ? (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={triggerReload}
            >
              Retry
            </Button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-4">
            <Empty className="border border-border py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClock />
                </EmptyMedia>
                <EmptyTitle>
                  {hasActiveFilters
                    ? "No matching follow-ups"
                    : EMPTY_COPY[view].title}
                </EmptyTitle>
                <EmptyDescription>
                  {hasActiveFilters
                    ? "Adjust your search or method filter to see more follow-ups."
                    : EMPTY_COPY[view].description}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleClearFilters}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Button type="button" onClick={openScheduleCreate}>
                    <CalendarPlus data-icon="inline-start" />
                    Schedule follow-up
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 md:hidden">
            {items.map((item) => {
              const isPending = item.status === "PENDING";
              return (
                <Card key={item.id}>
                  <CardContent className="flex flex-col gap-3 pt-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {item.lead ? (
                          <Link
                            href={`/leads/${item.lead.id}`}
                            className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:underline"
                          >
                            {item.lead.fullName}
                          </Link>
                        ) : (
                          <span className="text-sm font-medium text-foreground">
                            Unknown lead
                          </span>
                        )}
                        {item.lead?.mobile && (
                          <p className="font-mono text-xs tabular-nums text-muted-foreground">
                            {item.lead.mobile}
                          </p>
                        )}
                      </div>
                      <FollowUpStatusBadge status={item.displayStatus} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <CommunicationMethodBadge
                        method={item.communicationMethod}
                      />
                      <span className="font-mono tabular-nums">
                        {formatDateTimeInZone(item.scheduledAt, timezone)}
                      </span>
                    </div>

                    <p className="text-sm text-foreground">{item.purpose}</p>

                    {item.status === "COMPLETED" && item.outcome && (
                      <div className="rounded-md bg-muted/60 px-3 py-2 text-xs text-foreground">
                        <span className="font-medium">Outcome: </span>
                        {item.outcome}
                      </div>
                    )}

                    {item.status === "CANCELLED" && item.cancellationReason && (
                      <div className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          Reason:{" "}
                        </span>
                        {item.cancellationReason}
                      </div>
                    )}

                    {isPending && (
                      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                        <Button
                          type="button"
                          size="lg"
                          className="min-h-11"
                          onClick={() => setCompletingItem(item)}
                        >
                          <Check data-icon="inline-start" />
                          Complete
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className="min-h-11"
                          onClick={() => setReschedulingItem(item)}
                        >
                          Reschedule
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className="min-h-11"
                          onClick={() => openEdit(item)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="lg"
                          className="min-h-11"
                          onClick={() => setCancellingItem(item)}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="hidden md:block">
            <CardContent className="p-0">
              <div
                tabIndex={0}
                role="region"
                aria-label="Follow-ups table"
                className="max-h-[70vh] overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-secondary">
                    <TableRow>
                      <TableHead className="pl-4">Student</TableHead>
                      <TableHead>Scheduled</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Purpose / Outcome</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="pr-4 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const isPending = item.status === "PENDING";
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="pl-4">
                          <div className="flex flex-col">
                            {item.lead ? (
                              <Link
                                href={`/leads/${item.lead.id}`}
                                className="font-medium text-foreground underline-offset-4 hover:underline"
                              >
                                {item.lead.fullName}
                              </Link>
                            ) : (
                              <span className="font-medium">Unknown lead</span>
                            )}
                            {item.lead?.mobile && (
                              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                                {item.lead.mobile}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="font-mono text-xs tabular-nums text-foreground">
                          {formatDateTimeInZone(item.scheduledAt, timezone)}
                        </TableCell>

                        <TableCell>
                          <CommunicationMethodBadge
                            method={item.communicationMethod}
                          />
                        </TableCell>

                        <TableCell className="max-w-md whitespace-normal">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm text-foreground">
                              {item.purpose}
                            </span>
                            {item.status === "COMPLETED" && item.outcome && (
                              <span className="text-xs text-muted-foreground">
                                Outcome: {item.outcome}
                              </span>
                            )}
                            {item.status === "CANCELLED" &&
                              item.cancellationReason && (
                                <span className="text-xs text-muted-foreground">
                                  Reason: {item.cancellationReason}
                                </span>
                              )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <FollowUpStatusBadge status={item.displayStatus} />
                        </TableCell>

                        <TableCell className="pr-4 text-right">
                          {isPending ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => setCompletingItem(item)}
                              >
                                <Check data-icon="inline-start" />
                                Complete
                              </Button>

                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon-sm"
                                      aria-label={`Actions for ${
                                        item.lead?.fullName ?? "follow-up"
                                      }`}
                                    />
                                  }
                                >
                                  <MoreHorizontal />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuGroup>
                                    <DropdownMenuItem
                                      onClick={() => openEdit(item)}
                                    >
                                      <Pencil />
                                      <span>Edit details</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => setReschedulingItem(item)}
                                    >
                                      <CalendarClock />
                                      <span>Reschedule</span>
                                    </DropdownMenuItem>
                                    {item.lead ? (
                                      <DropdownMenuItem
                                        onClick={() => setDraftingItem(item)}
                                      >
                                        <Sparkles />
                                        <span>Draft AI message</span>
                                      </DropdownMenuItem>
                                    ) : null}
                                  </DropdownMenuGroup>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuGroup>
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onClick={() => setCancellingItem(item)}
                                    >
                                      <XCircle />
                                      <span>Cancel follow-up</span>
                                    </DropdownMenuItem>
                                  </DropdownMenuGroup>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          ) : item.lead ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              nativeButton={false}
                              render={<Link href={`/leads/${item.lead.id}`} />}
                            >
                              View lead
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Archived
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p + 1);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ScheduleFollowUpDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        editingFollowUp={editingItem}
        timezone={timezone}
        onSuccess={(_saved, mode) => {
          setFeedbackMessage(
            mode === "edit"
              ? "Follow-up details updated."
              : "Follow-up scheduled."
          );
          triggerReload();
        }}
      />

      <CompleteFollowUpDialog
        followUp={completingItem}
        open={Boolean(completingItem)}
        onOpenChange={(open) => {
          if (!open) setCompletingItem(null);
        }}
        onSuccess={() => {
          setFeedbackMessage("Follow-up marked as completed.");
          triggerReload();
        }}
      />

      <RescheduleFollowUpDialog
        followUp={reschedulingItem}
        open={Boolean(reschedulingItem)}
        onOpenChange={(open) => {
          if (!open) setReschedulingItem(null);
        }}
        timezone={timezone}
        onSuccess={() => {
          setFeedbackMessage(
            "Follow-up rescheduled. Previous schedule retained in history."
          );
          triggerReload();
        }}
      />

      <CancelFollowUpDialog
        followUp={cancellingItem}
        open={Boolean(cancellingItem)}
        onOpenChange={(open) => {
          if (!open) setCancellingItem(null);
        }}
        onSuccess={() => {
          setFeedbackMessage("Follow-up cancelled.");
          triggerReload();
        }}
      />

      <MessageGeneratorDialog
        open={Boolean(draftingItem)}
        onOpenChange={(open) => {
          if (!open) setDraftingItem(null);
        }}
        lead={
          draftingItem?.lead
            ? {
                id: draftingItem.lead.id,
                fullName: draftingItem.lead.fullName,
                courseName: draftingItem.lead.courseName,
                status: draftingItem.lead.status,
              }
            : null
        }
        defaultChannel={
          draftingItem?.communicationMethod === "EMAIL" ? "EMAIL" : "WHATSAPP"
        }
      />
    </div>
  );
}

export function FollowUpsClient() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <FollowUpsWorkspace />
    </Suspense>
  );
}
