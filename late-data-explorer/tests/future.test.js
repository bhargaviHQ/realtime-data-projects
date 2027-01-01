import assert from "node:assert/strict";
import test from "node:test";
import { addFutureEvent, setAsideFuture } from "../src/future.js";
import { replay } from "../src/replay.js";

const events = Array.from({ length: 10 }, (_, i) => ({ eventMs: i * 1000, publishedMs: i * 1000 + 200, type: "edit", wiki: "x", bot: false }));
const options = { sizeMs: 2000, delayMs: 1000 };

test("adds one event in the middle and leaves the original alone", () => {
  const changed = addFutureEvent(events, 60_000);
  assert.equal(events.length, 10);
  assert.equal(changed.length, 11);
  assert.equal(changed[5].eventMs, 65_000);
  assert.equal(changed[5].publishedMs, events[5].publishedMs);
});

test("one event from the future makes the normal events after it late", () => {
  assert.equal(replay(events, options).droppedEvents, 0);
  const result = replay(addFutureEvent(events, 60_000), options);
  assert.equal(result.droppedEvents, 5);
  assert.deepEqual(result.lost.map((w) => w.startMs), [6000, 8000]);
});

test("setting it aside gives the original events back", () => {
  const { kept, setAside } = setAsideFuture(addFutureEvent(events, 60_000), 10_000);
  assert.deepEqual(kept, events);
  assert.equal(setAside.length, 1);
});

test("an event exactly at the limit is kept", () => {
  const [event] = events;
  assert.equal(setAsideFuture([{ ...event, eventMs: event.publishedMs + 10 }], 10).kept.length, 1);
  assert.equal(setAsideFuture([{ ...event, eventMs: event.publishedMs + 11 }], 10).kept.length, 0);
});
