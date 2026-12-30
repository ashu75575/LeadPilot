import { API_BASE_URL, apiFetch, ApiError, type ApiResponse } from "./api";

export interface AiStructuredLead {
  id: string;
  fullName: string;
  courseName: string;
  sourceName: string;
  status: string | null;
  priority: string | null;
  createdAt?: string | null;
  lostAt?: string | null;
  lossDateSource?: "lostAt" | "activity" | "unknown" | null;
  lossReason?: string | null;
  lossRemarks?: string | null;
  isArchived?: boolean;
}

export interface AiStructuredDateRange {
  preset: string | null;
  fromDate: string | null;
  toDate: string | null;
  timezone: string;
  label: string;
}

export interface AiRejectedLeadId {
  id: string;
  reason: string;
}

export interface AiStructuredResponse {
  version: number;
  heading: string;
  finding: string;
  statusFilter: string | null;
  dateField: "lostAt" | "createdAt" | "all";
  dateRange: AiStructuredDateRange;
  sampleSize: number;
  shownCount: number;
  isTruncated: boolean;
  excludedUnknownDateCount: number;
  includeArchived: boolean;
  smallSampleWarning: boolean;
  leads: AiStructuredLead[];
  rejectedLeadIds: AiRejectedLeadId[];
}

export function validateStructuredResponse(
  raw: unknown
): AiStructuredResponse | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.heading !== "string" || !obj.heading.trim()) return null;
  if (typeof obj.finding !== "string") return null;
  if (typeof obj.sampleSize !== "number" || !Number.isFinite(obj.sampleSize)) {
    return null;
  }
  if (!Array.isArray(obj.leads)) return null;

  const validLeads: AiStructuredLead[] = [];
  for (const item of obj.leads) {
    if (!item || typeof item !== "object") continue;
    const l = item as Record<string, unknown>;
    if (typeof l.id !== "string" || !l.id.trim()) continue;
    validLeads.push({
      id: l.id,
      fullName:
        typeof l.fullName === "string" && l.fullName.trim()
          ? l.fullName
          : "Unknown student",
      courseName: typeof l.courseName === "string" ? l.courseName : "",
      sourceName: typeof l.sourceName === "string" ? l.sourceName : "",
      status: typeof l.status === "string" ? l.status : null,
      priority: typeof l.priority === "string" ? l.priority : null,
      createdAt: typeof l.createdAt === "string" ? l.createdAt : null,
      lostAt: typeof l.lostAt === "string" ? l.lostAt : null,
      lossDateSource:
        l.lossDateSource === "lostAt" ||
        l.lossDateSource === "activity" ||
        l.lossDateSource === "unknown"
          ? l.lossDateSource
          : null,
      lossReason: typeof l.lossReason === "string" ? l.lossReason : null,
      lossRemarks: typeof l.lossRemarks === "string" ? l.lossRemarks : null,
      isArchived: Boolean(l.isArchived),
    });
  }

  const rawRange = (obj.dateRange ?? {}) as Record<string, unknown>;
  return {
    version: typeof obj.version === "number" ? obj.version : 1,
    heading: obj.heading,
    finding: obj.finding,
    statusFilter: typeof obj.statusFilter === "string" ? obj.statusFilter : null,
    dateField:
      obj.dateField === "lostAt" ||
      obj.dateField === "createdAt" ||
      obj.dateField === "all"
        ? obj.dateField
        : "all",
    dateRange: {
      preset: typeof rawRange.preset === "string" ? rawRange.preset : null,
      fromDate: typeof rawRange.fromDate === "string" ? rawRange.fromDate : null,
      toDate: typeof rawRange.toDate === "string" ? rawRange.toDate : null,
      timezone:
        typeof rawRange.timezone === "string"
          ? rawRange.timezone
          : "Asia/Kolkata",
      label:
        typeof rawRange.label === "string"
          ? rawRange.label
          : "All recorded dates",
    },
    sampleSize: Math.max(0, Math.floor(obj.sampleSize)),
    shownCount: validLeads.length,
    isTruncated: Boolean(obj.isTruncated) || validLeads.length < obj.sampleSize,
    excludedUnknownDateCount:
      typeof obj.excludedUnknownDateCount === "number"
        ? Math.max(0, Math.floor(obj.excludedUnknownDateCount))
        : 0,
    includeArchived: Boolean(obj.includeArchived),
    smallSampleWarning:
      typeof obj.smallSampleWarning === "boolean"
        ? obj.smallSampleWarning
        : obj.sampleSize > 0 && obj.sampleSize < 5,
    leads: validLeads,
    rejectedLeadIds: Array.isArray(obj.rejectedLeadIds)
      ? obj.rejectedLeadIds.filter(
          (r): r is AiRejectedLeadId =>
            Boolean(r) &&
            typeof r === "object" &&
            typeof (r as AiRejectedLeadId).id === "string" &&
            typeof (r as AiRejectedLeadId).reason === "string"
        )
      : [],
  };
}

export interface AiToolCall {
  name: string;
  ok: boolean;
}

export type AiMessageStatus = "generating" | "completed" | "cancelled" | "failed";

export interface AiMessage {
  role: "user" | "assistant";
  content: string;
  toolMeta?: AiToolCall[];
  structuredLeads?: AiStructuredLead[];
  structuredResponse?: AiStructuredResponse | null;
  proposals?: AiActionProposal[];
  status?: AiMessageStatus;
  errorMessage?: string;
  createdAt: string;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  model: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiConversationDetail extends AiConversationSummary {
  messages: AiMessage[];
}

export interface AiAssistantResponse {
  conversationId: string;
  title: string;
  reply: string;
  structuredLeads: AiStructuredLead[];
  structuredResponse?: AiStructuredResponse | null;
  proposals?: AiActionProposal[];
  toolCalls: AiToolCall[];
  model: string;
}

export interface AiHealthData {
  configured: boolean;
  model: string;
  registeredTools: string[];
}

export async function fetchAiHealth(): Promise<AiHealthData> {
  const res = await apiFetch<AiHealthData>("/api/v1/ai/health", {
    cache: "no-store",
  });
  if (!res.data) {
    throw new ApiError("Invalid AI health response", 500);
  }
  return res.data;
}

export async function sendAssistantMessage(
  message: string,
  conversationId?: string | null
): Promise<AiAssistantResponse> {
  const res = await apiFetch<AiAssistantResponse>("/api/v1/ai/assistant", {
    method: "POST",
    body: JSON.stringify({
      message,
      conversationId: conversationId || null,
    }),
  });
  if (!res.data) {
    throw new ApiError("Invalid assistant response", 500);
  }
  return res.data;
}

export type AiStreamEvent =
  | { type: "start"; data: { conversationId: string | null } }
  | { type: "tool_start"; data: { name: string } }
  | { type: "tool_end"; data: { name: string; ok: boolean } }
  | { type: "structured_result"; data: { structuredResponse: AiStructuredResponse } }
  | { type: "delta"; data: { content: string } }
  | {
      type: "done";
      data: {
        conversationId: string | null;
        title: string;
        status: AiMessageStatus;
        structuredLeads: AiStructuredLead[];
        structuredResponse?: AiStructuredResponse | null;
        proposals?: AiActionProposal[];
        toolCalls: AiToolCall[];
        model: string;
      };
    }
  | { type: "error"; data: { message: string; status?: number } };

function parseSseBlock(block: string): AiStreamEvent | null {
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of block.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;

  try {
    const data = JSON.parse(dataLines.join("\n"));
    if (
      eventName === "start" ||
      eventName === "tool_start" ||
      eventName === "tool_end" ||
      eventName === "structured_result" ||
      eventName === "delta" ||
      eventName === "done" ||
      eventName === "error"
    ) {
      return { type: eventName, data } as AiStreamEvent;
    }
  } catch {
    return null;
  }
  return null;
}

export async function streamAssistantMessage({
  message,
  conversationId,
  signal,
  onEvent,
}: {
  message: string;
  conversationId?: string | null;
  signal: AbortSignal;
  onEvent: (event: AiStreamEvent) => void;
}): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/assistant/stream`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      message,
      conversationId: conversationId || null,
    }),
    signal,
  });

  if (!response.ok) {
    let payload: ApiResponse<unknown> | null = null;
    try {
      payload = (await response.json()) as ApiResponse<unknown>;
    } catch {
      payload = null;
    }
    throw new ApiError(
      payload?.message || `Request failed with ${response.status}`,
      response.status,
      payload?.errors ?? []
    );
  }

  if (!response.body) {
    throw new ApiError("Streaming response body is unavailable", 502);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";

      for (const block of blocks) {
        const parsed = parseSseBlock(block);
        if (parsed) {
          onEvent(parsed);
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const parsed = parseSseBlock(buffer);
      if (parsed) {
        onEvent(parsed);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function fetchAiConversations(): Promise<AiConversationSummary[]> {
  const res = await apiFetch<{ items: AiConversationSummary[] }>(
    "/api/v1/ai/conversations",
    { cache: "no-store" }
  );
  return res.data?.items ?? [];
}

export async function fetchAiConversation(
  conversationId: string
): Promise<AiConversationDetail> {
  const res = await apiFetch<{ conversation: AiConversationDetail }>(
    `/api/v1/ai/conversations/${conversationId}`,
    { cache: "no-store" }
  );
  if (!res.data?.conversation) {
    throw new ApiError("Conversation not found", 404);
  }
  return res.data.conversation;
}

export async function deleteAiConversation(
  conversationId: string
): Promise<void> {
  await apiFetch<null>(`/api/v1/ai/conversations/${conversationId}`, {
    method: "DELETE",
  });
}

// --- Communication Assistant (Phase 3) ---

export type MessageChannel = "WHATSAPP" | "EMAIL";
export type MessagePurpose =
  | "ADMISSION_FOLLOW_UP"
  | "INITIAL_ENQUIRY"
  | "FEE_FOLLOW_UP"
  | "RE_ENGAGEMENT"
  | "GENERAL_ENQUIRY";
export type MessageTone = "PROFESSIONAL" | "FRIENDLY" | "CONCISE" | "PERSUASIVE";
export type DraftStatus = "draft" | "edited" | "copied" | "archived";

export interface AiMessageDraft {
  id: string;
  leadId: string;
  channel: MessageChannel;
  purpose: MessagePurpose;
  tone: MessageTone;
  language: string;
  generatedContent: string;
  editedContent: string;
  status: DraftStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateMessageInput {
  leadId: string;
  channel: MessageChannel;
  purpose: MessagePurpose;
  tone: MessageTone;
  language: string;
  instructions?: string;
}

export interface GenerateMessageResult {
  draft: string;
  channel: MessageChannel;
  purpose: MessagePurpose;
  tone: MessageTone;
  language: string;
  model: string;
}

export async function generateAiMessageDraft(
  input: GenerateMessageInput
): Promise<GenerateMessageResult> {
  const res = await apiFetch<GenerateMessageResult>("/api/v1/ai/messages/generate", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.data) {
    throw new ApiError("Invalid message generation response", 500);
  }
  return res.data;
}

export async function fetchLeadMessageDrafts(
  leadId: string
): Promise<AiMessageDraft[]> {
  const res = await apiFetch<{ items: AiMessageDraft[] }>(
    `/api/v1/ai/messages/drafts?leadId=${encodeURIComponent(leadId)}`,
    { cache: "no-store" }
  );
  return res.data?.items ?? [];
}

export async function saveAiMessageDraft(input: {
  leadId: string;
  channel: MessageChannel;
  purpose: MessagePurpose;
  tone: MessageTone;
  language: string;
  generatedContent: string;
  editedContent?: string;
  status?: DraftStatus;
}): Promise<AiMessageDraft> {
  const res = await apiFetch<{ draft: AiMessageDraft }>("/api/v1/ai/messages/drafts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.data?.draft) {
    throw new ApiError("Failed to save draft", 500);
  }
  return res.data.draft;
}

export async function updateAiMessageDraft(
  draftId: string,
  updates: { editedContent?: string; status?: DraftStatus }
): Promise<AiMessageDraft> {
  const res = await apiFetch<{ draft: AiMessageDraft }>(
    `/api/v1/ai/messages/drafts/${draftId}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    }
  );
  if (!res.data?.draft) {
    throw new ApiError("Failed to update draft", 500);
  }
  return res.data.draft;
}

export async function deleteAiMessageDraft(draftId: string): Promise<void> {
  await apiFetch<null>(`/api/v1/ai/messages/drafts/${draftId}`, {
    method: "DELETE",
  });
}

// --- Approval-Gated Action Proposals (Phase 5) ---

export type ProposalActionType = "CREATE_FOLLOW_UP" | "UPDATE_LEAD_STATUS";
export type ProposalStatus =
  | "pending"
  | "executing"
  | "executed"
  | "rejected"
  | "expired"
  | "failed";

export interface AiActionProposal {
  id: string;
  actionType: ProposalActionType;
  source: "ai_assistant" | "recommendation";
  conversationId: string | null;
  recommendationId: string | null;
  leadId: string;
  leadName: string;
  courseName: string;
  originalValues: { status?: string } | null;
  payload: {
    leadId: string;
    scheduledAt?: string;
    communicationMethod?: string;
    purpose?: string;
    status?: string;
    reason?: string;
    reopenReason?: string;
  };
  status: ProposalStatus;
  expiresAt: string;
  executedAt: string | null;
  executionResult: Record<string, unknown> | null;
  error: string | null;
  createdAt: string;
}

export async function fetchAiProposals(
  status?: ProposalStatus
): Promise<AiActionProposal[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const res = await apiFetch<{ items: AiActionProposal[] }>(
    `/api/v1/ai/proposals${qs}`,
    { cache: "no-store" }
  );
  return res.data?.items ?? [];
}

export async function createAiProposal(input: {
  actionType: ProposalActionType;
  conversationId?: string | null;
  payload: AiActionProposal["payload"];
}): Promise<AiActionProposal> {
  const res = await apiFetch<{ proposal: AiActionProposal }>(
    "/api/v1/ai/proposals",
    {
      method: "POST",
      body: JSON.stringify({
        source: "ai_assistant",
        conversationId: input.conversationId || null,
        actionType: input.actionType,
        payload: input.payload,
      }),
    }
  );
  if (!res.data?.proposal) {
    throw new ApiError("Invalid proposal creation response", 500);
  }
  return res.data.proposal;
}

export async function approveAiProposal(
  proposalId: string
): Promise<AiActionProposal> {
  const res = await apiFetch<{ proposal: AiActionProposal }>(
    `/api/v1/ai/proposals/${proposalId}/approve`,
    { method: "POST" }
  );
  if (!res.data?.proposal) {
    throw new ApiError("Invalid proposal approval response", 500);
  }
  return res.data.proposal;
}

export async function rejectAiProposal(
  proposalId: string
): Promise<AiActionProposal> {
  const res = await apiFetch<{ proposal: AiActionProposal }>(
    `/api/v1/ai/proposals/${proposalId}/reject`,
    { method: "POST" }
  );
  if (!res.data?.proposal) {
    throw new ApiError("Invalid proposal rejection response", 500);
  }
  return res.data.proposal;
}
