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
