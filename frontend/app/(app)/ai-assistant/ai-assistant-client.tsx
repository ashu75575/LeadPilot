"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  History,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Wrench,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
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
  type AiConversationSummary,
  type AiHealthData,
  type AiMessage,
} from "@/lib/ai-api";
import { AiRichContent } from "./ai-rich-content";
import { ActionProposalCard } from "@/components/ai/action-proposal-card";

const SUGGESTED_PROMPTS = [
  "Summarize the current CRM performance",
  "Which leads have overdue follow-ups?",
  "Show all interested leads",
  "How many leads converted this month?",
  "Which lead source has the highest conversion rate?",
];

export function AiAssistantClient() {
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

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const stickToBottomRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamBufferRef = useRef("");
  const rafRef = useRef<number | null>(null);
  const shouldReduceMotion = useReducedMotion();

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
      // Keep UI usable even if history fetch fails
    } finally {
      setLoadingList(false);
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
    return () => {
      active = false;
      abortControllerRef.current?.abort();
      cancelPendingRaf();
    };
  }, [cancelPendingRaf]);

  // Smart auto-scroll: only scroll when user is already near the bottom
  useEffect(() => {
    if (stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: sending ? "auto" : "smooth" });
    }
  }, [messages, sending, activeTool]);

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
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  async function selectConversation(id: string) {
    stopGenerating();
    setError(null);
    setLoadingThread(true);
    setActiveId(id);
    setHistoryOpen(false);
    stickToBottomRef.current = true;
    try {
      const detail = await fetchAiConversation(id);
      setMessages(detail.messages);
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
    setError(null);
    setHistoryOpen(false);
    stickToBottomRef.current = true;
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
            updateActiveAssistant((msg) => ({
              ...msg,
              content: msg.content + remaining,
              status: event.data.status || "completed",
              toolMeta: event.data.toolCalls ?? msg.toolMeta,
              structuredLeads: event.data.structuredLeads ?? [],
              proposals: event.data.proposals ?? [],
            }));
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

  const historyList = (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Conversations</h2>
        <Button size="sm" variant="outline" onClick={startNewConversation}>
          <MessageSquarePlus className="mr-1.5 size-3.5" />
          New
        </Button>
      </div>
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {loadingList ? (
          <p className="px-2 py-3 text-xs text-muted-foreground">Loading…</p>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            No conversations yet.
          </p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center justify-between rounded-md px-2 py-2 text-sm transition-colors ${
                activeId === conv.id
                  ? "bg-accent text-accent-foreground font-medium"
                  : "hover:bg-muted/70 text-foreground"
              }`}
            >
              <button
                type="button"
                onClick={() => selectConversation(conv.id)}
                className="min-w-0 flex-1 truncate text-left"
              >
                {conv.title || "Untitled conversation"}
              </button>
              <button
                type="button"
                aria-label="Delete conversation"
                onClick={() => handleDelete(conv.id)}
                className="ml-2 shrink-0 rounded p-1 text-muted-foreground opacity-70 hover:bg-background hover:text-destructive md:opacity-0 md:group-hover:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-8rem)] min-h-[500px] flex-col gap-4 lg:flex-row">
      <Card className="hidden w-64 shrink-0 flex-col p-3 lg:flex">
        {historyList}
      </Card>

      <Card className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles className="size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold">
                LeadPilot AI Assistant
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                Approval-gated CRM assistant — grounded in live database records
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {health ? (
              <Badge variant={health.configured ? "secondary" : "outline"}>
                {health.configured ? "Connected" : "API key not set"}
              </Badge>
            ) : null}
            <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
              <SheetTrigger
                render={
                  <Button size="sm" variant="outline" className="lg:hidden">
                    <History className="mr-1.5 size-3.5" />
                    History
                  </Button>
                }
              />
              <SheetContent side="left" className="w-72 p-4">
                <SheetHeader className="pb-2">
                  <SheetTitle>AI History</SheetTitle>
                </SheetHeader>
                {historyList}
              </SheetContent>
            </Sheet>
          </div>
        </div>
        <Separator />

        {health && !health.configured ? (
          <div className="px-4 pt-3">
            <Alert>
              <AlertCircle className="size-4" />
              <AlertTitle>Groq API key not configured</AlertTitle>
              <AlertDescription>
                Add <code className="font-mono text-xs">GROQ_API_KEY</code> to{" "}
                <code className="font-mono text-xs">backend/.env</code> and
                restart the backend to enable live AI responses. Core CRM pages
                continue working normally.
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4"
        >
          {loadingThread ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <Empty className="my-auto border-none py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Sparkles className="size-5 text-primary" />
                </EmptyMedia>
                <EmptyTitle>
                  Ask anything about your leads &amp; follow-ups
                </EmptyTitle>
                <EmptyDescription>
                  Query active enquiries, overdue callbacks, source conversions,
                  or individual student histories.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <Button
                      key={prompt}
                      size="sm"
                      variant="outline"
                      onClick={() => handleSend(prompt)}
                      disabled={sending}
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              </EmptyContent>
            </Empty>
          ) : (
            messages.map((msg, idx) => {
              const isStreamingMsg =
                msg.role === "assistant" && msg.status === "generating";
              return (
                <motion.div
                  key={`${msg.createdAt}-${idx}-${msg.role}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className={`flex flex-col gap-2 ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[95%] sm:max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/70 border text-foreground"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      msg.content.length === 0 && isStreamingMsg ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Loader2 className="size-3.5 animate-spin" />
                          {activeTool
                            ? `Querying ${activeTool}…`
                            : "Thinking…"}
                        </div>
                      ) : (
                        <AiRichContent
                          content={msg.content}
                          isStreaming={isStreamingMsg}
                          onPromptSelect={(prompt) => handleSend(prompt)}
                          onPrefillInput={handlePrefillInput}
                        />
                      )
                    ) : (
                      <p className="whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    )}
                  </div>

                  {msg.role === "assistant" && msg.status === "cancelled" ? (
                    <Badge variant="outline" className="text-[11px] font-normal">
                      Generation stopped
                    </Badge>
                  ) : null}

                  {msg.role === "assistant" && msg.status === "failed" ? (
                    <Badge
                      variant="destructive"
                      className="text-[11px] font-normal"
                    >
                      Failed: {msg.errorMessage || "Interrupted"}
                    </Badge>
                  ) : null}

                  {msg.role === "assistant" &&
                  msg.toolMeta &&
                  msg.toolMeta.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.toolMeta.map((tool, tIdx) => (
                        <Badge
                          key={`${tool.name}-${tIdx}`}
                          variant="outline"
                          className="gap-1 text-[11px] font-normal"
                        >
                          <Wrench className="size-3" />
                          {tool.name}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {msg.role === "assistant" &&
                  msg.proposals &&
                  msg.proposals.length > 0 ? (
                    <div className="flex w-full flex-col gap-2">
                      {msg.proposals.map((prop) => (
                        <ActionProposalCard
                          key={prop.id}
                          initialProposal={prop}
                        />
                      ))}
                    </div>
                  ) : null}

                  {msg.role === "assistant" &&
                  msg.structuredLeads &&
                  msg.structuredLeads.length > 0 ? (
                    <div className="grid w-full max-w-[95%] gap-2 sm:max-w-[85%] sm:grid-cols-2">
                      {msg.structuredLeads.map((lead) => (
                        <Link
                          key={lead.id}
                          href={`/leads/${lead.id}`}
                          className="flex items-start justify-between rounded-lg border bg-card p-2.5 text-xs transition-colors hover:bg-accent/50"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {lead.fullName}
                            </p>
                            <p className="truncate text-muted-foreground">
                              {[lead.courseName, lead.sourceName]
                                .filter(Boolean)
                                .join(" · ") || "Lead"}
                            </p>
                            <div className="mt-1.5 flex gap-1">
                              {lead.status ? (
                                <Badge variant="secondary" className="text-[10px]">
                                  {lead.status}
                                </Badge>
                              ) : null}
                              {lead.priority ? (
                                <Badge variant="outline" className="text-[10px]">
                                  {lead.priority}
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                          <ArrowUpRight className="ml-2 size-3.5 shrink-0 text-muted-foreground" />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </motion.div>
              );
            })
          )}

          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>Assistant error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div ref={bottomRef} />
        </div>

        <Separator />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3"
        >
          <div className="flex items-end gap-2">
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask about leads, follow-ups, conversions, or student history…"
              className="min-h-[44px] max-h-32 resize-none"
              disabled={sending}
              rows={1}
            />
            {sending ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={stopGenerating}
                aria-label="Stop generating"
                title="Stop generating"
              >
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!input.trim()}
                aria-label="Send message"
              >
                <Send className="size-4" />
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
