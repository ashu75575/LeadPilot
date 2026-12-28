"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Play, RotateCcw, X } from "lucide-react";
import { AI_DEMO_SCENARIOS } from "./landing-data";

type ProposalState = "idle" | "approved" | "rejected" | "conflict";

const EASE = [0.22, 1, 0.36, 1] as const;

function formatCountdown(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function AiProposalDemo() {
  const [scenarioId, setScenarioId] = useState(AI_DEMO_SCENARIOS[0].id);
  const [phase, setPhase] = useState(3);
  const [streamCount, setStreamCount] = useState(999);
  const [proposalState, setProposalState] = useState<ProposalState>("idle");
  const [simulateDrift, setSimulateDrift] = useState(false);
  const [ttl, setTtl] = useState(898);

  const scenario =
    AI_DEMO_SCENARIOS.find((s) => s.id === scenarioId) ?? AI_DEMO_SCENARIOS[0];
  const words = scenario.streamText.split(" ");
  const displayedReply = words.slice(0, streamCount).join(" ");
  const isStreaming = phase === 3 && streamCount < words.length;

  useEffect(() => {
    if (proposalState !== "idle" || phase < 3) return;
    const id = window.setInterval(() => {
      setTtl((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [proposalState, phase]);

  useEffect(() => {
    if (phase >= 3) return;
    const t = window.setTimeout(
      () => setPhase((prev) => prev + 1),
      phase === 0 ? 350 : 480
    );
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== 3 || streamCount >= words.length) return;
    const t = window.setTimeout(
      () => setStreamCount((prev) => Math.min(words.length, prev + 2)),
      55
    );
    return () => window.clearTimeout(t);
  }, [phase, streamCount, words.length]);

  function resetStream(nextId = scenarioId) {
    setScenarioId(nextId);
    setProposalState("idle");
    setTtl(898);
    setPhase(0);
    setStreamCount(0);
  }

  function handleApprove() {
    setProposalState(simulateDrift ? "conflict" : "approved");
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/70 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.04em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          <span>leadpilot/ai-assistant</span>
          <span className="hidden opacity-40 sm:inline">·</span>
          <span className="hidden sm:inline">Simulated preview (no live write)</span>
        </div>
        <button
          type="button"
          onClick={() => resetStream()}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Play className="size-3" />
          Replay
        </button>
      </div>

      {/* Scenario tabs */}
      <div
        role="tablist"
        aria-label="AI workflow scenarios"
        className="flex border-b border-border"
      >
        {AI_DEMO_SCENARIOS.map((item) => {
          const active = item.id === scenario.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => resetStream(item.id)}
              className={`relative flex-1 px-4 py-3 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 ${
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="ai-demo-tab-rule"
                  transition={{ duration: 0.22, ease: EASE }}
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-primary"
                />
              ) : null}
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 bg-background p-4 sm:p-5">
        {/* Operator prompt */}
        <div className="rounded-lg border border-border bg-secondary/50 px-3.5 py-3">
          <p className="font-mono text-[10px] tracking-[0.06em] text-muted-foreground uppercase">
            Operator prompt
          </p>
          <p className="mt-1 text-xs leading-relaxed text-foreground sm:text-sm">
            {scenario.prompt}
          </p>
        </div>

        {/* Read-only tool calls */}
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 font-mono text-[10px] tracking-[0.06em] text-muted-foreground uppercase">
            <span>Read-only tool calls</span>
            <span>{phase < 3 ? "Executing" : "Complete"}</span>
          </div>
          <div className="divide-y divide-border">
            {scenario.tools.map((tool, idx) => {
              const done = phase >= idx + 1;
              return (
                <div
                  key={tool.name}
                  className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 font-mono text-[11px] transition-opacity duration-200 ${
                    done ? "opacity-100" : "opacity-40"
                  }`}
                >
                  <span className="text-primary">
                    {done ? "[ok]" : "[..]"} {tool.name}()
                  </span>
                  <span className="text-muted-foreground">
                    {done ? tool.result : "waiting"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Streamed assistant reply */}
        <div className="min-h-[40px] text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {phase === 3 ? (
            <>
              {displayedReply}
              {isStreaming ? (
                <span className="ml-1 inline-block h-3.5 w-1.5 translate-y-[2px] bg-primary" />
              ) : null}
            </>
          ) : (
            <span className="font-mono text-[11px] text-muted-foreground/70">
              Awaiting tool context…
            </span>
          )}
        </div>

        {/* Approval-gated proposal card */}
        <AnimatePresence mode="wait">
          {phase === 3 ? (
            <motion.div
              key={`${scenario.id}-proposal`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="overflow-hidden rounded-lg border border-primary/40 bg-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/40 px-4 py-2.5">
                <span className="font-mono text-xs font-medium text-foreground">
                  {scenario.proposal.tool}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-primary">
                  {proposalState === "idle"
                    ? `TTL ${formatCountdown(ttl)}`
                    : proposalState === "approved"
                      ? "EXECUTED ONCE"
                      : proposalState === "conflict"
                        ? "409 CONFLICT"
                        : "REJECTED"}
                </span>
              </div>

              <dl className="divide-y divide-border text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <dt className="text-muted-foreground">Target record</dt>
                  <dd className="font-medium text-foreground">
                    {scenario.proposal.target}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <dt className="text-muted-foreground">Proposed change</dt>
                  <dd className="font-mono text-[11px] text-foreground">
                    {scenario.proposal.change}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <dt className="text-muted-foreground">State guard</dt>
                  <dd className="font-mono text-[11px] text-muted-foreground">
                    {scenario.proposal.precondition}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-secondary/30 px-4 py-3">
                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-muted-foreground select-none">
                  <input
                    type="checkbox"
                    checked={simulateDrift}
                    onChange={(e) => {
                      setSimulateDrift(e.target.checked);
                      if (proposalState === "conflict") setProposalState("idle");
                    }}
                    className="size-3.5 rounded accent-primary"
                  />
                  <span>Simulate stale lead state (409)</span>
                </label>

                {proposalState === "idle" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProposalState("rejected")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="size-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={handleApprove}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Check className="size-3.5" />
                      Approve
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setProposalState("idle")}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <RotateCcw className="size-3" />
                    Reset
                  </button>
                )}
              </div>

              <AnimatePresence>
                {proposalState !== "idle" ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className={`overflow-hidden border-t px-4 py-3 text-xs ${
                      proposalState === "approved"
                        ? "border-status-success-border bg-status-success-bg text-status-success-fg"
                        : proposalState === "conflict"
                          ? "border-status-warning-border bg-status-warning-bg text-status-warning-fg"
                          : "border-border bg-secondary text-muted-foreground"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {proposalState === "approved" ? (
                        <Check className="mt-0.5 size-3.5 shrink-0" />
                      ) : proposalState === "conflict" ? (
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      ) : (
                        <X className="mt-0.5 size-3.5 shrink-0" />
                      )}
                      <span>
                        {proposalState === "approved"
                          ? scenario.proposal.successDetail
                          : proposalState === "conflict"
                            ? scenario.proposal.conflictDetail
                            : "Proposal discarded. Zero database writes performed."}
                      </span>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
