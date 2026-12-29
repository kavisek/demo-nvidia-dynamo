// Chat data model, and the pure functions that turn Dynamo's stream into a message.

export type Usage = { prompt_tokens: number; completion_tokens: number; total_tokens: number };

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  // The fields below apply only to assistant messages.
  status?: "running" | "done" | "error" | "stopped";
  thinking?: string;
  model?: string;
  error?: string;
  usage?: Usage;
  finishReason?: string;
  // Time from sending the request to the first token, and to the end of the reply.
  ttftMs?: number;
  durationMs?: number;
};

export type Chat = { id: string; title: string; updatedAt: number; messages: Message[] };

export type Params = { temperature: number; max_tokens: number };

export const DEFAULT_PARAMS: Params = { temperature: 0.7, max_tokens: 128 };

/** The parts of a chat.completion.chunk that the app uses. */
export type Chunk = {
  choices?: {
    delta?: { content?: string | null; reasoning_content?: string | null };
    finish_reason?: string | null;
  }[];
  usage?: Usage | null;
  error?: { message?: string } | string;
};

export function newChat(): Chat {
  return { id: crypto.randomUUID(), title: "New chat", updatedAt: Date.now(), messages: [] };
}

export function titleFrom(text: string): string {
  const line = text.trim().split("\n")[0];
  return line.length > 48 ? `${line.slice(0, 47)}...` : line || "New chat";
}

/** The conversation in the format that Dynamo expects, without failed or empty replies. */
export function toRequestMessages(messages: Message[]): { role: string; content: string }[] {
  return messages
    .filter((m) => m.content && m.status !== "error")
    .map(({ role, content }) => ({ role, content }));
}

/**
 * Splits buffered server-sent events into the data of each complete event, and the
 * incomplete remainder to keep for the next network read.
 */
export function parseEvents(buffer: string): { data: string[]; rest: string } {
  const parts = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = parts.pop() ?? "";
  const data = parts
    .map((event) =>
      event
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n"),
    )
    .filter(Boolean);
  return { data, rest };
}

/** Adds one chunk to an assistant message. */
export function applyChunk(message: Message, chunk: Chunk, elapsedMs: number): Message {
  if (chunk.error) {
    const error = typeof chunk.error === "string" ? chunk.error : (chunk.error.message ?? "Dynamo returned an error.");
    return { ...message, status: "error", error };
  }
  const choice = chunk.choices?.[0];
  const content = choice?.delta?.content ?? "";
  const thinking = choice?.delta?.reasoning_content ?? "";
  return {
    ...message,
    content: message.content + content,
    thinking: (message.thinking ?? "") + thinking,
    ttftMs: message.ttftMs ?? (content || thinking ? elapsedMs : undefined),
    finishReason: choice?.finish_reason ?? message.finishReason,
    usage: chunk.usage ?? message.usage,
  };
}

/** Sets the final status when the stream ends. */
export function finish(message: Message, elapsedMs: number): Message {
  const done = { ...message, durationMs: elapsedMs };
  if (message.status === "error") return done;
  if (!message.finishReason) return { ...done, status: "error", error: "The reply ended early." };
  return { ...done, status: "done" };
}

/** The message in an error response, whose shape depends on what failed. */
export function errorText(body: string, status: number): string {
  try {
    const json = JSON.parse(body);
    const text = json.message ?? json.error?.message ?? json.error;
    if (typeof text === "string" && text) return text;
  } catch {
    // Not JSON, so use the generic message.
  }
  return `Dynamo returned HTTP ${status}.`;
}

/** Output tokens per second after the first token. */
export function tokensPerSecond(message: Message): number | null {
  const { usage, ttftMs, durationMs } = message;
  if (!usage || ttftMs === undefined || durationMs === undefined) return null;
  if (usage.completion_tokens < 2 || durationMs <= ttftMs) return null;
  return (usage.completion_tokens - 1) / ((durationMs - ttftMs) / 1000);
}

/** Reads chats saved in the browser. A reply that was running can't be resumed. */
export function loadChats(raw: string | null): Chat[] {
  try {
    const chats = JSON.parse(raw ?? "[]");
    if (!Array.isArray(chats)) return [];
    return (chats as Chat[]).map((chat) => ({
      ...chat,
      messages: chat.messages.map((m) => (m.status === "running" ? { ...m, status: "stopped" as const } : m)),
    }));
  } catch {
    return [];
  }
}
