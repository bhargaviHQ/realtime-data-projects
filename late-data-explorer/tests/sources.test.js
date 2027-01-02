import assert from "node:assert/strict";
import test from "node:test";
import { replay } from "../src/replay.js";
import { SourceWatermarks, holdBack } from "../src/sources.js";

test("the slowest source sets the watermark", () => {
  const w = new SourceWatermarks({ count: 2, delayMs: 5 });
  w.see(0, 100, 0);
  assert.equal(w.watermarkMs, -Infinity, "one source has not said anything yet");
  w.see(1, 40, 0);
  assert.equal(w.watermarkMs, 35);
  w.see(1, 20, 0);
  assert.equal(w.watermarkMs, 35, "an older event does not move a source back");
});

test("a quiet source is left out after idleMs, and counts again when it returns", () => {
  const w = new SourceWatermarks({ count: 2, delayMs: 0, idleMs: 10 });
  w.see(0, 100, 0);
  w.see(1, 40, 0);
  w.tick(10);
  assert.equal(w.watermarkMs, 40);
  w.see(0, 111, 11);
  w.tick(11);
  assert.equal(w.watermarkMs, 111);
  w.see(1, 50, 12);
  assert.equal(w.watermarkMs, 50);
});

// Two wikis, one event each every second for 20 seconds, published at once.
const events = Array.from({ length: 40 }, (_, i) => {
  const time = Math.floor(i / 2) * 1000;
  return { eventMs: time, publishedMs: time, wiki: i % 2 ? "enwiki" : "commonswiki" };
}).flatMap((e, i) => (i % 2 ? [e] : [e, { ...e, wiki: "wikidatawiki" }, { ...e, wiki: "frwiki" }]));
const held = holdBack(events, 1, 6000);
const options = { sizeMs: 2000, delayMs: 0 };

test("holding back keeps every event and its time, and delivers late ones together", () => {
  assert.equal(held.length, events.length);
  assert.deepEqual(held.map((e) => e.eventMs).sort(), events.map((e) => e.eventMs).sort());
  assert.equal(held.filter((e) => e.wiki === "wikidatawiki" && e.publishedMs === 16_000).length, 7); // six held, one on time
});

test("one watermark is fast and drops, one per source waits and keeps", () => {
  const one = replay(held, options);
  assert.ok(one.droppedEvents > 0);
  const perSource = replay(held, { ...options, perSource: true });
  assert.equal(perSource.droppedEvents, 0);
  assert.ok(perSource.longestWaitMs > one.longestWaitMs);
  const left = replay(held, { ...options, perSource: true, idleMs: 2000 });
  assert.ok(left.droppedEvents > 0 && left.droppedEvents <= one.droppedEvents);
  assert.ok(left.longestWaitMs < perSource.longestWaitMs);
});
