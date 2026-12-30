"use client";

import { useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { ArrowUpRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const SANITIZE_SCHEMA = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [
      ...(defaultSchema.attributes?.code || []),
      ["className", /^language-(?:[a-z0-9-]+)$/i],
    ],
    input: [
      ...(defaultSchema.attributes?.input || []),
      ["type", "checkbox"],
      "checked",
      "disabled",
    ],
  },
};

const CHART_COLORS = [
  "bg-[var(--chart-1)]",
  "bg-[var(--chart-2)]",
  "bg-[var(--chart-3)]",
  "bg-[var(--chart-4)]",
  "bg-[var(--chart-5)]",
];

/**
 * Normalizes compact single-line pipe tables (e.g. `| A | B | |---|---| | 1 | 2 |`)
 * into valid multi-line GFM tables so remark-gfm always parses them.
 */
function normalizeMarkdownTables(raw: string): string {
  return raw
    .replace(/\|\s+\|/g, "|\n|")
    .replace(/([^\n])\n(\|[^\n]+\|\n\|[\s:|-]+\|)/g, "$1\n\n$2");
}

function isSafeInternalHref(href: string): boolean {
  return (
    href.startsWith("/") &&
    !href.startsWith("//") &&
    !href.startsWith("/proposals/")
  );
}

function safeParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface ChartBlockData {
  title?: string;
  data?: Array<{ label?: string; value?: number }>;
}

function UiBlockPending() {
  return (
    <div className="my-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      Preparing visual component…
    </div>
  );
}

function UiChartBlock({ raw, isStreaming }: { raw: string; isStreaming?: boolean }) {
  const parsed = safeParseJson<ChartBlockData>(raw);
  if (!parsed && isStreaming) return <UiBlockPending />;
  const rows = (parsed?.data || []).filter(
    (d): d is { label: string; value: number } =>
      typeof d?.label === "string" && typeof d?.value === "number" && Number.isFinite(d.value)
  );
  if (rows.length === 0) return null;

  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <Card className="my-3 shadow-none">
      {parsed?.title ? (
        <CardHeader className="px-3.5 py-2.5">
          <CardTitle className="text-xs font-semibold">{parsed.title}</CardTitle>
        </CardHeader>
      ) : null}
      <CardContent className="flex flex-col gap-2.5 px-3.5 pb-3 pt-1">
        {rows.map((row, idx) => {
          const pct = Math.max(2, Math.round((row.value / max) * 100));
          return (
            <div key={`${row.label}-${idx}`} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-medium">{row.label}</span>
                <span className="ml-2 shrink-0 font-mono tabular-nums text-muted-foreground">
                  {row.value}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${CHART_COLORS[idx % CHART_COLORS.length]}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

interface ActionsBlockData {
  actions?: Array<{
    label?: string;
    href?: string;
    prompt?: string;
    prefill?: string;
    variant?: "default" | "outline" | "secondary";
  }>;
}

const INPUT_REQUIRED_PROMPT_RE =
  /^(provide|specify|enter|tell|share|describe)\b|\b(additional changes|further changes|edit (the )?(message |whatsapp |email )?draft)\b/i;

function humanizePrefill(rawPrefill: string, label?: string): string {
  const trimmed = rawPrefill.trim();
  if (/^(propose_|get_|search_)[a-z_]+/i.test(trimmed)) {
    if (/propose_create_followup/i.test(trimmed)) {
      return label
        ? `${label} for tomorrow at `
        : "Schedule a follow-up for ";
    }
    if (/propose_update_lead_status/i.test(trimmed)) {
      return label ? `${label} to ` : "Update lead status to ";
    }
    return label ? `${label}: ` : "";
  }
  return trimmed;
}

function UiActionsBlock({
  raw,
  onPromptSelect,
  onPrefillInput,
  isStreaming,
}: {
  raw: string;
  onPromptSelect?: (prompt: string) => void;
  onPrefillInput?: (text: string) => void;
  isStreaming?: boolean;
}) {
  const parsed = safeParseJson<ActionsBlockData>(raw);
  if (!parsed && isStreaming) return <UiBlockPending />;
  const actions = (parsed?.actions || []).filter(
    (a) => typeof a?.label === "string" && a.label.trim().length > 0
  );
  if (actions.length === 0) return null;

  return (
    <div className="my-2.5 flex flex-wrap gap-2">
      {actions.map((action, idx) => {
        const variant =
          action.variant === "default" || action.variant === "secondary"
            ? action.variant
            : "outline";
        if (action.href && isSafeInternalHref(action.href)) {
          return (
            <Button
              key={`${action.label}-${idx}`}
              size="sm"
              variant={variant}
              render={
                <Link href={action.href}>
                  {action.label}
                  <ArrowUpRight className="ml-1 size-3.5" />
                </Link>
              }
            />
          );
        }
        if (action.prefill && onPrefillInput) {
          return (
            <Button
              key={`${action.label}-${idx}`}
              type="button"
              size="sm"
              variant={variant}
              onClick={() =>
                onPrefillInput(humanizePrefill(action.prefill!, action.label))
              }
            >
              {action.label}
            </Button>
          );
        }
        if (action.prompt) {
          // Route edit/input-required buttons to the composer instead of auto-sending vague prompts
          const needsUserInput =
            INPUT_REQUIRED_PROMPT_RE.test(action.label || "") ||
            INPUT_REQUIRED_PROMPT_RE.test(action.prompt);
          if (needsUserInput && onPrefillInput) {
            return (
              <Button
                key={`${action.label}-${idx}`}
                type="button"
                size="sm"
                variant={variant}
                onClick={() => onPrefillInput("Revise the draft to: ")}
              >
                {action.label}
              </Button>
            );
          }
          if (onPromptSelect) {
            return (
              <Button
                key={`${action.label}-${idx}`}
                type="button"
                size="sm"
                variant={variant}
                onClick={() => onPromptSelect(action.prompt!)}
              >
                {action.label}
              </Button>
            );
          }
        }
        return null;
      })}
    </div>
  );
}

interface SelectBlockData {
  label?: string;
  placeholder?: string;
  options?: Array<{ label?: string; prompt?: string }>;
}

function UiSelectBlock({
  raw,
  onPromptSelect,
  isStreaming,
}: {
  raw: string;
  onPromptSelect?: (prompt: string) => void;
  isStreaming?: boolean;
}) {
  const parsed = safeParseJson<SelectBlockData>(raw);
  if (!parsed && isStreaming) return <UiBlockPending />;
  const options = (parsed?.options || []).filter(
    (o): o is { label: string; prompt: string } =>
      typeof o?.label === "string" && typeof o?.prompt === "string"
  );
  if (options.length === 0 || !onPromptSelect) return null;

  return (
    <div className="my-2.5 flex flex-col gap-1.5 sm:flex-row sm:items-center">
      {parsed?.label ? (
        <span className="text-xs font-medium text-muted-foreground">
          {parsed.label}
        </span>
      ) : null}
      <Select
        onValueChange={(val) => {
          if (typeof val === "string" && val) {
            onPromptSelect(val);
          }
        }}
      >
        <SelectTrigger size="sm" className="w-full sm:w-56 bg-background">
          <SelectValue placeholder={parsed?.placeholder || "Choose an option…"} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((opt, idx) => (
              <SelectItem key={`${opt.label}-${idx}`} value={opt.prompt}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

interface ChecklistBlockData {
  title?: string;
  items?: Array<{ label?: string; checked?: boolean }>;
}

function UiChecklistBlock({ raw, isStreaming }: { raw: string; isStreaming?: boolean }) {
  const parsed = safeParseJson<ChecklistBlockData>(raw);
  const initial = (parsed?.items || []).filter(
    (i): i is { label: string; checked?: boolean } => typeof i?.label === "string"
  );
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(initial.map((item, i) => [i, Boolean(item.checked)]))
  );

  if (!parsed && isStreaming) return <UiBlockPending />;
  if (initial.length === 0) return null;

  return (
    <Card className="my-2.5 shadow-none">
      {parsed?.title ? (
        <CardHeader className="px-3.5 py-2">
          <CardTitle className="text-xs font-semibold">{parsed.title}</CardTitle>
        </CardHeader>
      ) : null}
      <CardContent className="flex flex-col gap-1.5 px-3.5 pb-3 pt-1">
        {initial.map((item, idx) => {
          const isChecked = Boolean(checkedMap[idx]);
          return (
            <button
              key={`${item.label}-${idx}`}
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              onClick={() =>
                setCheckedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
              }
              className="flex items-start gap-2 rounded px-1 py-1 text-left text-xs hover:bg-muted/60"
            >
              <span
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${
                  isChecked
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background"
                }`}
              >
                {isChecked ? <Check className="size-3" /> : null}
              </span>
              <span className={isChecked ? "line-through text-muted-foreground" : ""}>
                {item.label}
              </span>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function AiRichContent({
  content,
  onPromptSelect,
  onPrefillInput,
  isStreaming = false,
}: {
  content: string;
  onPromptSelect?: (prompt: string) => void;
  onPrefillInput?: (text: string) => void;
  isStreaming?: boolean;
}) {
  const normalized = normalizeMarkdownTables(content);

  return (
    <div className="flex flex-col gap-1 text-sm leading-relaxed break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeSanitize, SANITIZE_SCHEMA]]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-3 mb-1 text-base font-semibold tracking-tight first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-3 mb-1 text-sm font-semibold tracking-tight first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 mb-1 text-sm font-medium first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="my-1 first:mt-0 last:mb-0 leading-relaxed">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="my-1.5 flex flex-col gap-1 list-disc pl-5">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-1.5 flex flex-col gap-1 list-decimal pl-5">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-primary/40 pl-3 text-muted-foreground italic">
              {children}
            </blockquote>
          ),
          hr: () => <Separator className="my-2.5" />,
          table: ({ children }) => (
            <div className="my-2.5 w-full overflow-x-auto rounded-[10px] border bg-card">
              <Table className="min-w-max">{children}</Table>
            </div>
          ),
          thead: ({ children }) => (
            <TableHeader className="bg-muted/50">{children}</TableHeader>
          ),
          tbody: ({ children }) => <TableBody>{children}</TableBody>,
          tr: ({ children }) => <TableRow>{children}</TableRow>,
          th: ({ children }) => (
            <TableHead className="h-9 px-3 text-xs font-semibold whitespace-nowrap">
              {children}
            </TableHead>
          ),
          td: ({ children }) => (
            <TableCell className="px-3 py-2 text-xs sm:text-sm align-top">
              {children}
            </TableCell>
          ),
          a: ({ href, children }) => {
            if (href && isSafeInternalHref(href)) {
              return (
                <Link
                  href={href}
                  className="font-medium text-primary underline underline-offset-4"
                >
                  {children}
                </Link>
              );
            }
            if (href && /^https?:\/\//i.test(href)) {
              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary underline underline-offset-4"
                >
                  {children}
                </a>
              );
            }
            return <span>{children}</span>;
          },
          input: ({ type, checked }) => {
            if (type === "checkbox") {
              return (
                <span
                  aria-hidden="true"
                  className={`mr-1.5 inline-flex size-3.5 items-center justify-center rounded border align-middle ${
                    checked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background"
                  }`}
                >
                  {checked ? <Check className="size-2.5" /> : null}
                </span>
              );
            }
            return null;
          },
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const raw = String(children).replace(/\n$/, "");
            const lang = /language-([a-z0-9-]+)/i.exec(className || "")?.[1];

            if (lang === "ui-chart") {
              return <UiChartBlock raw={raw} isStreaming={isStreaming} />;
            }
            if (lang === "ui-actions" || lang === "ui-cta") {
              return (
                <UiActionsBlock
                  raw={raw}
                  onPromptSelect={onPromptSelect}
                  onPrefillInput={onPrefillInput}
                  isStreaming={isStreaming}
                />
              );
            }
            if (lang === "ui-select") {
              return (
                <UiSelectBlock
                  raw={raw}
                  onPromptSelect={onPromptSelect}
                  isStreaming={isStreaming}
                />
              );
            }
            if (lang === "ui-checklist") {
              return <UiChecklistBlock raw={raw} isStreaming={isStreaming} />;
            }
            // Fallback: if the model tagged a UI block as ```json (or untagged), detect and render it
            if (lang === "json" || !lang) {
              const maybeUi = safeParseJson<Record<string, unknown>>(raw);
              if (maybeUi) {
                if (Array.isArray(maybeUi.actions)) {
                  return (
                    <UiActionsBlock
                      raw={raw}
                      onPromptSelect={onPromptSelect}
                      onPrefillInput={onPrefillInput}
                      isStreaming={isStreaming}
                    />
                  );
                }
                if (Array.isArray(maybeUi.data)) {
                  return <UiChartBlock raw={raw} isStreaming={isStreaming} />;
                }
                if (Array.isArray(maybeUi.options)) {
                  return (
                    <UiSelectBlock
                      raw={raw}
                      onPromptSelect={onPromptSelect}
                      isStreaming={isStreaming}
                    />
                  );
                }
                if (Array.isArray(maybeUi.items)) {
                  return <UiChecklistBlock raw={raw} isStreaming={isStreaming} />;
                }
              }
            }
            if (lang) {
              return (
                <pre className="my-2 overflow-x-auto rounded-lg border bg-background p-3 font-mono text-xs">
                  <code>{raw}</code>
                </pre>
              );
            }
            return (
              <code className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-xs">
                {children}
              </code>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
      {isStreaming ? (
        <span
          aria-label="Generating response"
          className="inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary/80 align-middle"
        />
      ) : null}
    </div>
  );
}
