"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { Markdown } from "@/components/Markdown";
import {
  applyChunk,
  type Chat,
  DEFAULT_PARAMS,
  errorText,
  finish,
  loadChats,
  type Message,
  newChat,
  type Params,
  parseEvents,
  titleFrom,
  tokensPerSecond,
  toRequestMessages,
} from "@/lib/chat";

const STORAGE_KEY = "dynamo-chat:v1";
const MODELS_POLL_MS = 10_000;
const MAX_TOKENS = [32, 128, 512, 2048];
const SUGGESTIONS = ["Say hello.", "Explain what NVIDIA Dynamo does.", "List three facts about Kubernetes."];

type Models = { status: "loading" | "ok" | "down"; ids: string[]; error?: string };

function initialChats(): Chat[] {
  const saved = loadChats(localStorage.getItem(STORAGE_KEY));
  return saved.length ? saved : [newChat()];
}

function useModels(): Models {
  const [models, setModels] = useState<Models>({ status: "loading", ids: [] });
  useEffect(() => {
    let active = true;
    async function load() {
      let next: Models;
      try {
        const response = await fetch("/api/models");
        const body = await response.text();
        next = response.ok
          ? { status: "ok", ids: (JSON.parse(body).data ?? []).map((m: { id: string }) => m.id) }
          : { status: "down", ids: [], error: errorText(body, response.status) };
      } catch {
        next = { status: "down", ids: [], error: "The app server is unreachable." };
      }
      if (active) setModels(next);
    }
    void load();
    const timer = setInterval(load, MODELS_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return models;
}

export default function ChatApp({ visible }: { visible: boolean }) {
  const [chats, setChats] = useState<Chat[]>(initialChats);
  const [activeId, setActiveId] = useState(() => chats[0].id);
  const [input, setInput] = useState("");
  const [params, setParams] = useState<Params>(DEFAULT_PARAMS);
  const [chosenModel, setChosenModel] = useState("");
  // Running replies by chat ID, so that each chat can stream on its own.
  const runs = useRef(new Map<string, AbortController>());
  const bottom = useRef<HTMLDivElement>(null);
  const models = useModels();

  const chat = chats.find((c) => c.id === activeId) ?? chats[0];
  const model = models.ids.includes(chosenModel) ? chosenModel : (models.ids[0] ?? "");
  const running = chat.messages.at(-1)?.status === "running";

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch {
      // The browser's storage is full or blocked. The chats still work until a reload.
    }
  }, [chats]);

  useEffect(() => {
    if (visible) bottom.current?.scrollIntoView({ block: "end" });
  }, [visible, chat.id, chat.messages]);

  function updateMessage(chatId: string, message: Message) {
    setChats((all) =>
      all.map((c) =>
        c.id === chatId ? { ...c, messages: c.messages.map((m) => (m.id === message.id ? message : m)) } : c,
      ),
    );
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || !model || running) return;
    const chatId = chat.id;
    const now = Date.now();
    const user: Message = { id: crypto.randomUUID(), role: "user", content, createdAt: now };
    let reply: Message = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      createdAt: now,
      status: "running",
      model,
    };
    const history = [...chat.messages, user];
    setChats((all) => [
      {
        ...chat,
        title: chat.messages.length ? chat.title : titleFrom(content),
        updatedAt: now,
        messages: [...history, reply],
      },
      ...all.filter((c) => c.id !== chatId),
    ]);
    setInput("");

    const controller = new AbortController();
    runs.current.set(chatId, controller);
    const started = performance.now();
    const elapsed = () => performance.now() - started;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model, messages: toRequestMessages(history), ...params }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error(errorText(await response.text(), response.status));
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const events = parseEvents(buffer + value);
        buffer = events.rest;
        for (const data of events.data) {
          if (data !== "[DONE]") reply = applyChunk(reply, JSON.parse(data), elapsed());
        }
        updateMessage(chatId, reply);
      }
      reply = finish(reply, elapsed());
    } catch (error) {
      reply = controller.signal.aborted
        ? { ...reply, status: "stopped", durationMs: elapsed() }
        : { ...reply, status: "error", error: error instanceof Error ? error.message : String(error) };
    } finally {
      runs.current.delete(chatId);
    }
    updateMessage(chatId, reply);
  }

  function startChat() {
    const empty = chats.find((c) => c.messages.length === 0);
    const next = empty ?? newChat();
    if (!empty) setChats((all) => [next, ...all]);
    setActiveId(next.id);
  }

  function deleteChat(id: string) {
    runs.current.get(id)?.abort();
    const rest = chats.filter((c) => c.id !== id);
    const next = rest.length ? rest : [newChat()];
    setChats(next);
    if (id === chat.id) setActiveId(next[0].id);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(input);
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <button className="new-chat" onClick={startChat}>
          + New chat
        </button>
        <div className="chat-list">
          {chats.map((c) => (
            <div key={c.id} className={c.id === chat.id ? "chat-item active" : "chat-item"}>
              <button className="chat-open" onClick={() => setActiveId(c.id)}>
                <span className="chat-title">{c.title}</span>
                <span className="chat-meta">{new Date(c.updatedAt).toLocaleString()}</span>
              </button>
              <button className="chat-delete" aria-label={`Delete ${c.title}`} onClick={() => deleteChat(c.id)}>
                &times;
              </button>
            </div>
          ))}
        </div>
      </aside>
      <main className="main">
        <div className="messages">
          {chat.messages.length === 0 && (
            <div className="empty">
              <h2>Test your Dynamo deployment</h2>
              <p className="muted">
                Messages go to the Dynamo frontend. The mocker backend replies with random text.
              </p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="suggestion" disabled={!model} onClick={() => void send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {chat.messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          <div ref={bottom} />
        </div>
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <div className="params">
            <span className="chip" role="status" title={models.error}>
              <span className={`dot ${models.status}`} aria-hidden />
              {models.status === "loading" && "Connecting..."}
              {models.status === "down" && "Dynamo unreachable"}
              {models.status === "ok" && (model ? "Connected" : "No model is ready")}
            </span>
            <label>
              Model
              <select value={model} disabled={!model} onChange={(e) => setChosenModel(e.target.value)}>
                {!model && <option value="">None</option>}
                {models.ids.map((id) => (
                  <option key={id}>{id}</option>
                ))}
              </select>
            </label>
            <label>
              Temperature
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={params.temperature}
                onChange={(e) => setParams({ ...params, temperature: Number(e.target.value) })}
              />
              <span className="value">{params.temperature.toFixed(1)}</span>
            </label>
            <label>
              Max tokens
              <select
                value={params.max_tokens}
                onChange={(e) => setParams({ ...params, max_tokens: Number(e.target.value) })}
              >
                {MAX_TOKENS.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="composer-row">
            <textarea
              rows={2}
              value={input}
              aria-label="Message"
              placeholder="Send a message. Shift+Enter adds a line."
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
            />
            {running ? (
              <button type="button" className="stop" onClick={() => runs.current.get(chat.id)?.abort()}>
                Stop
              </button>
            ) : (
              <button type="submit" disabled={!model || !input.trim()}>
                Send
              </button>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  if (message.role === "user") {
    return (
      <div className="msg user">
        <div className="bubble">{message.content}</div>
      </div>
    );
  }
  return (
    <div className="msg assistant">
      <div className="bubble">
        {message.thinking && (
          <details>
            <summary>Thinking</summary>
            <pre>{message.thinking}</pre>
          </details>
        )}
        <Markdown text={message.content} />
        {message.status === "running" && <span className="spinner" role="status" aria-label="Replying" />}
        {message.error && <div className="msg-error">{message.error}</div>}
        {message.status !== "running" && <div className="msg-foot">{stats(message)}</div>}
      </div>
    </div>
  );
}

function stats(message: Message): string {
  const speed = tokensPerSecond(message);
  return [
    message.model,
    message.status === "stopped" && "stopped",
    message.finishReason === "length" && "reached max tokens",
    message.ttftMs !== undefined && `first token ${Math.round(message.ttftMs)} ms`,
    message.durationMs !== undefined && `total ${(message.durationMs / 1000).toFixed(2)} s`,
    message.usage && `${message.usage.prompt_tokens} in, ${message.usage.completion_tokens} out`,
    speed !== null && `${speed.toFixed(1)} tokens/s`,
  ]
    .filter(Boolean)
    .join(" · ");
}
