import assert from "node:assert/strict";
import test from "node:test";
import { parseEvent } from "../src/event.js";

const message = {
  meta: { domain: "en.wikipedia.org", dt: "2026-12-31T17:36:39.250Z" },
  timestamp: Date.parse("2026-12-31T17:36:38Z") / 1000,
  type: "edit",
  wiki: "enwiki",
  bot: false,
  user: "Someone",
  title: "A page",
  comment: "a comment",
};

test("keeps both times in milliseconds", () => {
  const event = parseEvent(message);
  assert.equal(event.publishedMs - event.eventMs, 1250);
});

test("does not keep the user, title or comment", () => {
  assert.deepEqual(Object.keys(parseEvent(message)), ["eventMs", "publishedMs", "type", "wiki", "bot"]);
});

test("skips canary events and events without a usable time", () => {
  assert.equal(parseEvent({ ...message, meta: { ...message.meta, domain: "canary" } }), null);
  assert.equal(parseEvent({ ...message, timestamp: undefined }), null);
  assert.equal(parseEvent({ ...message, meta: { domain: "en.wikipedia.org" } }), null);
});
