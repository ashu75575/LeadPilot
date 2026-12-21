import { API_BASE_URL, apiFetch, ApiError, type ApiResponse } from "./api";

export interface AiStructuredLead {
  id: string;
  fullName: string;
  courseName: string;
  sourceName: string;
  status: string | null;
  priority: string | null;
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
  | { type: "delta"; data: { content: string } }
  | {
      type: "done";
      data: {
        conversationId: string | null;
        title: string;
        status: AiMessageStatus;
        structuredLeads: AiStructuredLead[];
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
