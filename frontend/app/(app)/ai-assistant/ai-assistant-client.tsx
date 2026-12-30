"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  History,
  Loader2,
  Menu,
  MessageSquarePlus,
  PhoneCall,
  Send,
  Square,
  Trash2,
  TrendingUp,
  UserX,
  Wrench,
  X,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  deleteAiConversation,
  fetchAiConversation,
  fetchAiConversations,
  fetchAiHealth,
  streamAssistantMessage,
  validateStructuredResponse,
  type AiActionProposal,
  type AiConversationSummary,
  type AiHealthData,
  type AiMessage,
  type AiStructuredLead,
} from "@/lib/ai-api";
import {
  fetchDashboardSummary,
  type DashboardSummary,
} from "@/lib/followups-api";
import { useOpenMobileNav } from "@/components/app-shell/app-shell";
import { AppHeaderAccountControls } from "@/components/app-shell/app-header";
import { ActionProposalCard } from "@/components/ai/action-proposal-card";
import { EvidencePanelContent } from "@/components/ai/evidence-panel";
import { StructuredFindingView } from "@/components/ai/structured-finding-view";
import { AiRichContent } from "./ai-rich-content";

interface StartActionRow {
  id: string;
  label: string;
  description: string;
  prompt: string;
  primary?: boolean;
  icon: typeof PhoneCall;
}

const START_ACTIONS: StartActionRow[] = [
  {
    id: "overdue",
    label: "Clear overdue calls",
    description: "Inspect overdue follow-ups and draft pending call proposals",
    prompt: "Which leads have overdue follow-ups? Show the records and suggest follow-up calls for my approval.",
    primary: true,
    icon: PhoneCall,
  },
  {
    id: "interested",
    label: "Move interested leads forward",
    description: "Review active interested enquiries without a completed admission",
    prompt: "Show all active interested leads and suggest next follow-ups for my approval.",
    icon: TrendingUp,
  },
  {
    id: "lost",
    label: "Understand lost leads",
    description: "Review lost records, loss dates, and recorded loss reasons",
    prompt: "Show lost leads from the last 3 months (including archived) with their loss dates and loss reasons.",
    icon: UserX,
  },
  {
    id: "sources",
    label: "Compare lead sources",
    description: "Check 30-day enquiries and admissions across each source",
    prompt: "Compare lead sources over the last 30 days by enquiries and admissions.",
    icon: BarChart3,
  },
];

function computeStartHeadline(summary: DashboardSummary | null): string {
  if (!summary) return "Check today’s leads and follow-ups";
  const { pending, overdue, dueToday } = summary.followUps;
  if (overdue > 0) {
    if (pending > 0 && overdue === pending) {
      return `All ${overdue} pending ${overdue === 1 ? "follow-up is" : "follow-ups are"} overdue.`;
    }
    return `${overdue} of ${pending} pending follow-ups ${overdue === 1 ? "is" : "are"} overdue.`;
  }
  if (dueToday > 0) {
    return `${dueToday} pending ${dueToday === 1 ? "follow-up is" : "follow-ups are"} due today.`;
  }
  if (pending > 0) {
    return `${pending} upcoming ${pending === 1 ? "follow-up" : "follow-ups"} scheduled.`;
  }
  const interested = summary.lifetime.byStatus?.INTERESTED ?? 0;
  if (interested > 0) {
    return `${interested} interested ${interested === 1 ? "lead is" : "leads are"} ready to move forward.`;
  }
  return "No pending follow-ups are overdue.";
}

export function AiAssistantClient() {
  const openMobileNav = useOpenMobileNav();
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<AiHealthData | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [selectedLead, setSelectedLead] = useState<AiStructuredLead | null>(null);
  const [evidenceDrawerOpen, setEvidenceDrawerOpen] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const stickToBottomRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamBufferRef = useRef("");
  const rafRef = useRef<number | null>(null);

  const cancelPendingRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const items = await fetchAiConversations();
      setConversations(items);
    } catch {
      // Non-blocking: workspace remains usable without history list
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadDashboardFacts = useCallback(async () => {
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const data = await fetchDashboardSummary("30d");
      setDashboard(data);
    } catch (err) {
      setDashboardError(
        err instanceof ApiError
          ? err.message
          : "Unable to load live CRM summary."
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAiConversations()
      .then((items) => {
        if (active) setConversations(items);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingList(false);
      });
    fetchAiHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    fetchDashboardSummary("30d")
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((err) => {
        if (active) {
          setDashboardError(
            err instanceof ApiError
              ? err.message
              : "Unable to load live CRM summary."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingDashboard(false);
      });
    return () => {
      active = false;
      abortControllerRef.current?.abort();
      cancelPendingRaf();
    };
  }, [cancelPendingRaf]);

  useEffect(() => {
    if (stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: sending ? "auto" : "smooth" });
    }
  }, [messages, sending, activeTool]);

  // Select the first lead automatically when a new answer references leads
  const referencedLeadsExist = messages.some(
    (m) =>
      m.role === "assistant" &&
      ((m.structuredResponse?.leads?.length ?? 0) > 0 ||
        (m.structuredLeads?.length ?? 0) > 0)
  );

  function handleSelectLead(lead: AiStructuredLead) {
    setSelectedLead(lead);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setEvidenceDrawerOpen(true);
    }
  }

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 120;
  }

  function stopGenerating() {
    abortControllerRef.current?.abort();
  }

  function handlePrefillInput(text: string) {
    setInput(text);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function selectConversation(id: string) {
    stopGenerating();
    setError(null);
    setLoadingThread(true);
    setActiveId(id);
    setHistoryOpen(false);
    setSelectedLead(null);
    setEvidenceDrawerOpen(false);
    stickToBottomRef.current = true;
    try {
      const detail = await fetchAiConversation(id);
      const normalized = detail.messages.map((m) => ({
        ...m,
        structuredResponse: m.structuredResponse
          ? validateStructuredResponse(m.structuredResponse)
          : null,
      }));
      setMessages(normalized);
      // Pick the latest referenced lead for the evidence panel
      for (let i = normalized.length - 1; i >= 0; i -= 1) {
        const msg = normalized[i];
        const firstLead =
          msg.structuredResponse?.leads?.[0] || msg.structuredLeads?.[0];
        if (firstLead) {
          setSelectedLead(firstLead);
          break;
        }
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load conversation."
      );
      setMessages([]);
    } finally {
      setLoadingThread(false);
    }
  }

  function startNewConversation() {
    stopGenerating();
    setActiveId(null);
    setMessages([]);
    setSelectedLead(null);
    setEvidenceDrawerOpen(false);
    setError(null);
    setHistoryOpen(false);
    stickToBottomRef.current = true;
    loadDashboardFacts();
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function handleDelete(id: string) {
    try {
      await deleteAiConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        startNewConversation();
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete conversation."
      );
    }
  }

  const updateActiveAssistant = useCallback(
    (updater: (msg: AiMessage) => AiMessage) => {
      setMessages((prev) => {
        if (prev.length === 0) return prev;
        const lastIdx = prev.length - 1;
        const last = prev[lastIdx];
        if (last.role !== "assistant") return prev;
        const next = prev.slice();
        next[lastIdx] = updater(last);
        return next;
      });
    },
    []
  );

  const handleProposalUpdated = useCallback((updated: AiActionProposal) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.proposals?.some((p) => p.id === updated.id)
          ? {
              ...msg,
              proposals: msg.proposals.map((p) =>
                p.id === updated.id ? updated : p
              ),
            }
          : msg
      )
    );
    loadDashboardFacts();
  }, [loadDashboardFacts]);

  const flushStreamBuffer = useCallback(() => {
    rafRef.current = null;
    const chunk = streamBufferRef.current;
    if (!chunk) return;
    streamBufferRef.current = "";
    updateActiveAssistant((msg) => ({
      ...msg,
      content: msg.content + chunk,
    }));
  }, [updateActiveAssistant]);

  async function handleSend(rawText?: string) {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;

    setError(null);
    if (!rawText) setInput("");
    stickToBottomRef.current = true;

    const nowIso = new Date().toISOString();
    const userMsg: AiMessage = {
      role: "user",
      content: text,
      createdAt: nowIso,
    };
    const placeholderAssistant: AiMessage = {
      role: "assistant",
      content: "",
      toolMeta: [],
      structuredLeads: [],
      structuredResponse: null,
      proposals: [],
      status: "generating",
      createdAt: nowIso,
    };

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setSending(true);
    setActiveTool(null);
    streamBufferRef.current = "";

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let receivedTerminalEvent = false;

    try {
      await streamAssistantMessage({
        message: text,
        conversationId: activeId,
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === "start") {
            if (event.data.conversationId) {
              setActiveId(event.data.conversationId);
            }
          } else if (event.type === "tool_start") {
            setActiveTool(event.data.name);
          } else if (event.type === "tool_end") {
            setActiveTool(null);
            updateActiveAssistant((msg) => ({
              ...msg,
              toolMeta: [
                ...(msg.toolMeta ?? []),
                { name: event.data.name, ok: event.data.ok },
              ],
            }));
          } else if (event.type === "structured_result") {
            const validated = validateStructuredResponse(
              event.data.structuredResponse
            );
            if (validated) {
              updateActiveAssistant((msg) => ({
                ...msg,
                structuredResponse: validated,
              }));
              if (validated.leads[0]) {
                setSelectedLead(validated.leads[0]);
              }
            }
          } else if (event.type === "delta") {
            streamBufferRef.current += event.data.content;
            if (rafRef.current === null) {
              rafRef.current = requestAnimationFrame(flushStreamBuffer);
            }
          } else if (event.type === "done") {
            receivedTerminalEvent = true;
            cancelPendingRaf();
            const remaining = streamBufferRef.current;
            streamBufferRef.current = "";
            if (event.data.conversationId) {
              setActiveId(event.data.conversationId);
            }
            const validatedDone = event.data.structuredResponse
              ? validateStructuredResponse(event.data.structuredResponse)
              : null;
            updateActiveAssistant((msg) => ({
              ...msg,
              content: msg.content + remaining,
              status: event.data.status || "completed",
              toolMeta: event.data.toolCalls ?? msg.toolMeta,
              structuredLeads: event.data.structuredLeads ?? [],
              structuredResponse: validatedDone ?? msg.structuredResponse ?? null,
              proposals: event.data.proposals ?? [],
            }));
            const firstLead =
              validatedDone?.leads?.[0] || event.data.structuredLeads?.[0];
            if (firstLead) {
              setSelectedLead(firstLead);
            }
            loadConversations();
          } else if (event.type === "error") {
            receivedTerminalEvent = true;
            cancelPendingRaf();
            const remaining = streamBufferRef.current;
            streamBufferRef.current = "";
            updateActiveAssistant((msg) => ({
              ...msg,
              content: msg.content + remaining,
              status: "failed",
              errorMessage: event.data.message,
            }));
            setError(event.data.message);
          }
        },
      });

      if (!receivedTerminalEvent) {
        cancelPendingRaf();
        const remaining = streamBufferRef.current;
        streamBufferRef.current = "";
        updateActiveAssistant((msg) => ({
          ...msg,
          content: msg.content + remaining,
          status: "failed",
          errorMessage: "Response stream ended unexpectedly.",
        }));
      }
    } catch (err) {
      cancelPendingRaf();
      const remaining = streamBufferRef.current;
      streamBufferRef.current = "";

      if (controller.signal.aborted) {
        updateActiveAssistant((msg) => ({
          ...msg,
          content: msg.content + remaining,
          status: "cancelled",
        }));
        loadConversations();
      } else {
        const message =
          err instanceof ApiError
            ? err.message
            : "Unable to reach the AI assistant. Please try again.";
        setError(message);
        updateActiveAssistant((msg) => ({
          ...msg,
          content: msg.content + remaining,
          status: "failed",
          errorMessage: message,
        }));
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setActiveTool(null);
      setSending(false);
    }
  }

  const showEvidenceColumn = Boolean(referencedLeadsExist && selectedLead);
  const startHeadline = computeStartHeadline(dashboard);

  return (
    <div className="ai-workspace flex h-full w-full flex-col overflow-hidden bg-[var(--ai-bg)] text-[var(--ai-text)]">
      {/* SINGLE HEADER: merges view title, History, New chat, Schedule follow-up, theme toggle, user menu */}
      <header className="sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--ai-border)] bg-[var(--ai-surface)] px-3 py-1.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          {openMobileNav ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={openMobileNav}
              aria-label="Open navigation menu"
              className="min-h-[44px] min-w-[44px] rounded-[8px] md:hidden"
            >
              <Menu className="size-5" />
            </Button>
          ) : null}
          <h1 className="truncate text-[16px] font-medium text-[var(--ai-text)]">
            AI Assistant
          </h1>

          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-[44px] rounded-[8px] px-3 text-[14px] text-[var(--ai-muted)] hover:text-[var(--ai-text)]"
                >
                  <History className="mr-1.5 size-4" strokeWidth={1.6} />
                  <span className="hidden sm:inline">History</span>
                </Button>
              }
            />
            <SheetContent
              side="left"
              className="ai-workspace w-80 border-[var(--ai-border)] bg-[var(--ai-surface)] p-0"
            >
              <SheetHeader className="border-b border-[var(--ai-border)] px-4 py-3">
                <SheetTitle className="text-[15px] font-medium text-[var(--ai-text)]">
                  History
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Past AI Assistant conversations
                </SheetDescription>
              </SheetHeader>
              <div className="flex h-[calc(100%-61px)] flex-col p-3">
                <div className="flex-1 space-y-1 overflow-y-auto">
                  {loadingList ? (
                    <p className="px-2 py-3 text-[14px] text-[var(--ai-muted)]">
                      Loading…
                    </p>
                  ) : conversations.length === 0 ? (
                    <p className="px-2 py-3 text-[14px] text-[var(--ai-muted)]">
                      No conversations yet.
                    </p>
                  ) : (
                    conversations.map((conv) => (
                      <div
                        key={conv.id}
                        className={`group flex min-h-[44px] items-center justify-between rounded-[8px] px-2.5 text-[14px] transition-colors ${
                          activeId === conv.id
                            ? "bg-[var(--ai-surface-raised)] font-medium text-[var(--ai-text)]"
                            : "text-[var(--ai-muted)] hover:bg-[var(--ai-surface-raised)] hover:text-[var(--ai-text)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectConversation(conv.id)}
                          className="min-w-0 flex-1 truncate py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                        >
                          {conv.title || "Untitled conversation"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${conv.title || "conversation"}`}
                          onClick={() => handleDelete(conv.id)}
                          className="ml-1 flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-[8px] text-[var(--ai-muted)] hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <Button
            type="button"
            variant="ghost"
            onClick={startNewConversation}
            className="min-h-[44px] rounded-[8px] px-3 text-[14px] text-[var(--ai-muted)] hover:text-[var(--ai-text)]"
          >
            <MessageSquarePlus className="mr-1.5 size-4" strokeWidth={1.6} />
            <span className="hidden sm:inline">New chat</span>
          </Button>
        </div>

        <AppHeaderAccountControls compact />
      </header>

      {/* BODY: Centre column (max 760px) + Right evidence panel (300px on desktop, drawer on narrow) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto px-4 py-6 sm:px-6"
          >
            <div className="mx-auto flex w-full max-w-[760px] flex-col gap-8">
              {health && !health.configured ? (
                <Alert className="rounded-[12px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)]">
                  <AlertCircle className="size-4 text-[var(--ai-amber)]" />
                  <AlertTitle className="text-[15px]">
                    Groq API key not configured
                  </AlertTitle>
                  <AlertDescription className="text-[14px] text-[var(--ai-muted)]">
                    Add <code className="font-mono text-xs">GROQ_API_KEY</code> to{" "}
                    <code className="font-mono text-xs">backend/.env</code> and
                    restart the backend to enable live AI responses.
                  </AlertDescription>
                </Alert>
              ) : null}

              {loadingThread ? (
                <div className="flex items-center justify-center py-20 text-[15px] text-[var(--ai-muted)]">
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Loading conversation…
                </div>
              ) : messages.length === 0 ? (
                /* START VIEW */
                <section aria-label="Start workspace" className="pt-4 sm:pt-10">
                  {loadingDashboard ? (
                    <div className="flex items-center gap-2 text-[15px] text-[var(--ai-muted)]">
                      <Loader2 className="size-4 animate-spin" />
                      Checking live follow-ups and 30-day metrics…
                    </div>
                  ) : dashboardError ? (
                    <div className="mb-6 rounded-[12px] border border-[var(--ai-border-strong)] bg-[var(--ai-surface)] p-4">
                      <p className="text-[15px] text-[var(--ai-text)]">
                        {dashboardError}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={loadDashboardFacts}
                        className="mt-3 min-h-[44px] rounded-[8px] border-[var(--ai-border-strong)]"
                      >
                        Retry
                      </Button>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-[34px] font-medium leading-[1.15] tracking-[-0.025em] text-[var(--ai-text)] [text-wrap:balance]">
                        {startHeadline}
                      </h2>
                      <p className="mt-3 text-[15px] tabular-nums text-[var(--ai-muted)]">
                        Last 30 days:{" "}
                        <span className="text-[var(--ai-text)]">
                          {dashboard?.periodSummary.leadsCreated ?? 0} new leads
                        </span>{" "}
                        ·{" "}
                        <span className="text-[var(--ai-text)]">
                          {dashboard?.periodSummary.admissions ?? 0} admissions
                        </span>
                      </p>
                    </>
                  )}

                  <ul
                    aria-label="Quick actions"
                    className="mt-8 flex flex-col gap-3"
                  >
                    {START_ACTIONS.map((action) => {
                      const Icon = action.icon;
                      return (
                        <li key={action.id}>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => handleSend(action.prompt)}
                            className={`flex min-h-[60px] w-full items-center justify-between gap-4 rounded-[12px] border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)] disabled:opacity-50 ${
                              action.primary
                                ? "border-[var(--ai-accent)] bg-[var(--ai-surface)] hover:bg-[var(--ai-surface-raised)]"
                                : "border-[var(--ai-border)] bg-[var(--ai-surface)] hover:border-[var(--ai-border-strong)] hover:bg-[var(--ai-surface-raised)]"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3.5">
                              <span
                                className={`flex size-9 shrink-0 items-center justify-center rounded-[8px] ${
                                  action.primary
                                    ? "bg-[var(--ai-accent)] text-[var(--ai-accent-fg)]"
                                    : "bg-[var(--ai-surface-raised)] text-[var(--ai-muted)]"
                                }`}
                              >
                                <Icon className="size-4" strokeWidth={1.6} />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[15px] font-medium text-[var(--ai-text)]">
                                  {action.label}
                                </p>
                                <p className="truncate text-[13px] text-[var(--ai-muted)]">
                                  {action.description}
                                </p>
                              </div>
                            </div>
                            <ArrowRight
                              className={`size-4 shrink-0 ${
                                action.primary
                                  ? "text-[var(--ai-accent)]"
                                  : "text-[var(--ai-muted)]"
                              }`}
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : (
                /* CONVERSATION / CHAT VIEW: user messages right, assistant responses left */
                <div className="flex flex-col gap-6">
                  {messages.map((msg, idx) => {
                    const isStreamingMsg =
                      msg.role === "assistant" && msg.status === "generating";

                    if (msg.role === "user") {
                      return (
                        <div
                          key={`${msg.createdAt}-${idx}-user`}
                          className="flex w-full justify-end"
                        >
                          <div className="max-w-[85%] rounded-[12px] border border-[var(--ai-border-strong)] bg-[var(--ai-surface-raised)] px-4 py-2.5 text-[15px] leading-relaxed text-[var(--ai-text)] sm:max-w-[75%]">
                            <p className="whitespace-pre-wrap break-words">
                              {msg.content}
                            </p>
                          </div>
                        </div>
                      );
                    }

                    // Structured finding view (server-hydrated via present_lead_finding)
                    if (msg.structuredResponse) {
                      return (
                        <div
                          key={`${msg.createdAt}-${idx}-structured`}
                          className="flex w-full flex-col items-start gap-4 border-b border-[var(--ai-border)] pb-7 last:border-b-0"
                        >
                          <div className="w-full max-w-full">
                            <StructuredFindingView
                              structured={msg.structuredResponse}
                              proposals={msg.proposals}
                              selectedLeadId={selectedLead?.id ?? null}
                              onSelectLead={handleSelectLead}
                              onProposalUpdated={handleProposalUpdated}
                            />
                          </div>
                          {msg.content.trim() ? (
                            <div className="w-full text-[15px] text-[var(--ai-muted)]">
                              <AiRichContent
                                content={msg.content}
                                isStreaming={isStreamingMsg}
                                onPromptSelect={(p) => handleSend(p)}
                                onPrefillInput={handlePrefillInput}
                              />
                            </div>
                          ) : null}
                          {selectedLead ? (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setEvidenceDrawerOpen(true)}
                              className="min-h-[44px] w-fit rounded-[8px] border-[var(--ai-border-strong)] text-[14px] xl:hidden"
                            >
                              Open evidence panel
                            </Button>
                          ) : null}
                        </div>
                      );
                    }

                    // Legacy saved markdown conversations & non-structured replies
                    return (
                      <div
                        key={`${msg.createdAt}-${idx}-assistant`}
                        className="flex w-full flex-col items-start gap-3 border-b border-[var(--ai-border)] pb-7 last:border-b-0"
                      >
                        <div className="w-full rounded-[12px] border border-[var(--ai-border)] bg-[var(--ai-surface)] p-4 sm:p-5">
                          {msg.content.length === 0 && isStreamingMsg ? (
                            <div className="flex items-center gap-2 text-[14px] text-[var(--ai-muted)]">
                              <Loader2 className="size-4 animate-spin" />
                              {activeTool
                                ? `Checking ${activeTool.replaceAll("_", " ")}…`
                                : "Thinking…"}
                            </div>
                          ) : (
                            <AiRichContent
                              content={msg.content}
                              isStreaming={isStreamingMsg}
                              onPromptSelect={(prompt) => handleSend(prompt)}
                              onPrefillInput={handlePrefillInput}
                            />
                          )}
                        </div>

                        {msg.status === "cancelled" ? (
                          <Badge variant="outline" className="w-fit border-[var(--ai-border-strong)] text-[12px] text-[var(--ai-muted)]">
                            Generation stopped
                          </Badge>
                        ) : null}

                        {msg.status === "failed" ? (
                          <Badge variant="destructive" className="w-fit text-[12px]">
                            Failed: {msg.errorMessage || "Interrupted"}
                          </Badge>
                        ) : null}

                        {msg.toolMeta && msg.toolMeta.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.toolMeta.map((tool, tIdx) => (
                              <Badge
                                key={`${tool.name}-${tIdx}`}
                                variant="outline"
                                className="gap-1 border-[var(--ai-border)] text-[12px] font-normal text-[var(--ai-muted)]"
                              >
                                <Wrench className="size-3" />
                                {tool.name}
                              </Badge>
                            ))}
                          </div>
                        ) : null}

                        {msg.proposals && msg.proposals.length > 0 ? (
                          <div className="flex w-full flex-col gap-3">
                            {msg.proposals.map((prop) => (
                              <ActionProposalCard
                                key={prop.id}
                                initialProposal={prop}
                                onUpdated={handleProposalUpdated}
                              />
                            ))}
                          </div>
                        ) : null}

                        {msg.structuredLeads && msg.structuredLeads.length > 0 ? (
                          <div className="flex w-full flex-col gap-2">
                            {msg.structuredLeads.map((lead) => (
                              <div
                                key={lead.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--ai-border)] bg-[var(--ai-surface)] px-4 py-3 text-[14px]"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleSelectLead(lead)}
                                  className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                                >
                                  <span className="font-medium text-[var(--ai-text)]">
                                    {lead.fullName}
                                  </span>
                                  <span className="ml-2 text-[13px] text-[var(--ai-muted)]">
                                    {[lead.courseName, lead.sourceName]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                </button>
                                <Link
                                  href={`/leads/${lead.id}`}
                                  className="inline-flex min-h-[44px] items-center rounded-[8px] border border-[var(--ai-border-strong)] px-3 text-[13px] font-medium text-[var(--ai-text)] hover:bg-[var(--ai-surface-raised)]"
                                >
                                  View record
                                </Link>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}

              {error ? (
                <Alert variant="destructive" className="rounded-[12px]">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Assistant error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* FIXED BOTTOM COMPOSER */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="shrink-0 border-t border-[var(--ai-border)] bg-[var(--ai-bg)] px-4 py-3 sm:px-6"
          >
            <div className="mx-auto flex w-full max-w-[760px] items-end gap-2">
              <Label htmlFor="ai-message-input" className="sr-only">
                Ask LeadPilot AI Assistant
              </Label>
              <Textarea
                id="ai-message-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask about overdue calls, lost leads, sources, or a student…"
                className="min-h-[44px] max-h-36 resize-none rounded-[8px] border-[var(--ai-border-strong)] bg-[var(--ai-surface)] px-3.5 py-2.5 text-[15px] text-[var(--ai-text)] placeholder:text-[var(--ai-muted)] focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                disabled={sending}
                rows={1}
              />
              {sending ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={stopGenerating}
                  aria-label="Stop generating"
                  className="min-h-[44px] min-w-[44px] shrink-0 rounded-[8px] border-[var(--ai-border-strong)]"
                >
                  <Square className="size-4 fill-current" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="min-h-[44px] shrink-0 rounded-[8px] bg-[var(--ai-accent)] px-4 text-[14px] font-medium text-[var(--ai-accent-fg)] hover:bg-[var(--ai-accent-hover)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                >
                  <Send className="mr-1.5 size-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              )}
            </div>
          </form>
        </div>

        {/* RIGHT EVIDENCE PANEL (desktop, 300px) */}
        {showEvidenceColumn && selectedLead ? (
          <aside
            aria-label="Lead evidence panel"
            className="hidden w-[300px] shrink-0 flex-col border-l border-[var(--ai-border)] bg-[var(--ai-surface)] xl:flex"
          >
            <EvidencePanelContent lead={selectedLead} />
          </aside>
        ) : null}

        {/* NARROW SCREEN EVIDENCE DRAWER */}
        <Sheet open={evidenceDrawerOpen} onOpenChange={setEvidenceDrawerOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="ai-workspace w-[320px] max-w-[92vw] border-[var(--ai-border)] bg-[var(--ai-surface)] p-0"
          >
            <SheetHeader className="flex flex-row items-center justify-between border-b border-[var(--ai-border)] px-4 py-2.5">
              <SheetTitle className="text-[15px] font-medium text-[var(--ai-text)]">
                Record evidence
              </SheetTitle>
              <SheetDescription className="sr-only">
                Selected lead details, loss note, and activity timeline
              </SheetDescription>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close evidence panel"
                onClick={() => setEvidenceDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-[8px]"
              >
                <X className="size-4" />
              </Button>
            </SheetHeader>
            {selectedLead ? (
              <div className="h-[calc(100%-65px)]">
                <EvidencePanelContent
                  lead={selectedLead}
                  onNavigate={() => setEvidenceDrawerOpen(false)}
                />
              </div>
            ) : null}
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
