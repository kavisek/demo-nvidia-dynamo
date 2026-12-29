import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyChunk,
  errorText,
  finish,
  loadChats,
  type Message,
  parseEvents,
  titleFrom,
  tokensPerSecond,
  toRequestMessages,
} from "../src/lib/chat.ts";

const reply = (fields: Partial<Message> = {}): Message => ({
  id: "a",
  role: "assistant",
  content: "",
  createdAt: 0,
  status: "running",
  ...fields,
});

test("parseEvents keeps an event that is split across reads", () => {
  const first = parseEvents('data: {"a":1}\n\ndata: {"b"');
  assert.deepEqual(first, { data: ['{"a":1}'], rest: 'data: {"b"' });
  assert.deepEqual(parseEvents(`${first.rest}:2}\n\ndata: [DONE]\n\n`), { data: ['{"b":2}', "[DONE]"], rest: "" });
});

test("parseEvents ignores comments and accepts CRLF", () => {
  assert.deepEqual(parseEvents(": keep-alive\r\n\r\ndata: x\r\n\r\n").data, ["x"]);
});

test("a stream becomes a finished message with its statistics", () => {
  let m = reply();
  m = applyChunk(m, { choices: [{ delta: { content: "Hel" } }] }, 100);
  m = applyChunk(m, { choices: [{ delta: { content: "lo" } }] }, 200);
  m = applyChunk(m, { choices: [{ delta: {}, finish_reason: "stop" }] }, 300);
  m = applyChunk(m, { choices: [], usage: { prompt_tokens: 9, completion_tokens: 11, total_tokens: 20 } }, 300);
  m = finish(m, 1100);
  assert.equal(m.content, "Hello");
  assert.equal(m.status, "done");
  assert.equal(m.ttftMs, 100);
  assert.equal(tokensPerSecond(m), 10);
});

test("reasoning is kept apart from the reply", () => {
  const m = applyChunk(reply(), { choices: [{ delta: { reasoning_content: "hmm" } }] }, 50);
  assert.equal(m.thinking, "hmm");
  assert.equal(m.content, "");
  assert.equal(m.ttftMs, 50);
});

test("errors and early ends are reported", () => {
  const failed = finish(applyChunk(reply(), { error: { message: "no workers" } }, 5), 10);
  assert.equal(failed.status, "error");
  assert.equal(failed.error, "no workers");
  assert.equal(finish(reply({ content: "Hel" }), 10).status, "error");
});

test("errorText reads the known error shapes", () => {
  assert.equal(errorText('{"message":"bad model"}', 404), "bad model");
  assert.equal(errorText('{"error":{"message":"busy"}}', 503), "busy");
  assert.equal(errorText("<html>", 500), "Dynamo returned HTTP 500.");
});

test("failed and empty replies aren't sent back to the model", () => {
  const user: Message = { id: "u", role: "user", content: "Hi", createdAt: 0 };
  const sent = toRequestMessages([user, reply({ content: "part", status: "error" }), reply(), user]);
  assert.deepEqual(sent, [
    { role: "user", content: "Hi" },
    { role: "user", content: "Hi" },
  ]);
});

test("loadChats survives bad data and stops interrupted replies", () => {
  assert.deepEqual(loadChats(null), []);
  assert.deepEqual(loadChats("{nope"), []);
  const saved = JSON.stringify([{ id: "c", title: "t", updatedAt: 0, messages: [reply()] }]);
  assert.equal(loadChats(saved)[0].messages[0].status, "stopped");
});

test("titleFrom shortens the first line", () => {
  assert.equal(titleFrom("Hi\nthere"), "Hi");
  assert.equal(titleFrom("x".repeat(60)).length, 50);
});
