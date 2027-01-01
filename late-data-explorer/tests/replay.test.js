import assert from "node:assert/strict";
import test from "node:test";
import { replay } from "../src/replay.js";

// The event for time 8 arrives after the event for time 12.
const events = [[1, 2], [12, 13], [8, 14], [25, 26]].map(([eventMs, publishedMs]) => ({ eventMs, publishedMs }));

test("without a delay the late event is dropped and its window is wrong", () => {
  const result = replay(events, { sizeMs: 10, delayMs: 0 });
  assert.equal(result.droppedEvents, 1);
  assert.equal(result.wrongWindows, 1);
  assert.deepEqual(result.closed[0], { startMs: 0, endMs: 10, count: 1, waitMs: 3, corrected: 0, dropped: 1 });
});

test("a delay fixes the count and makes the window wait longer", () => {
  const result = replay(events, { sizeMs: 10, delayMs: 5 });
  assert.equal(result.droppedEvents, 0);
  assert.deepEqual(result.closed, [
    { startMs: 0, endMs: 10, count: 2, waitMs: 16, corrected: 0, dropped: 0 },
    { startMs: 10, endMs: 20, count: 1, waitMs: 6, corrected: 0, dropped: 0 },
  ]);
  assert.equal(result.stillOpen, 1);
});

test("every event is counted, dropped or still in an open window", () => {
  for (const delayMs of [0, 3, 5, 50]) {
    const r = replay(events, { sizeMs: 10, delayMs });
    const counted = r.closed.reduce((sum, w) => sum + w.count, 0);
    assert.ok(counted + r.droppedEvents <= events.length);
    assert.equal(r.stillOpen === 0, counted + r.droppedEvents === events.length);
  }
});

test("says which events were dropped, in arrival order", () => {
  assert.deepEqual(replay(events, { sizeMs: 10, delayMs: 0 }).isLate, [false, false, true, false]);
});

test("corrections fix the count without a longer wait for the first result", () => {
  const result = replay(events, { sizeMs: 10, delayMs: 0, allowedMs: 5 });
  assert.equal(result.droppedEvents, 0);
  assert.equal(result.wrongWindows, 0);
  assert.equal(result.corrections, 1);
  assert.deepEqual(result.isCorrection, [false, false, true, false]);
  assert.deepEqual(result.closed[0], { startMs: 0, endMs: 10, count: 1, waitMs: 3, corrected: 1, dropped: 0 });
});

test("lists windows that gave no result, but not those from before the recording", () => {
  const late = [[21, 22], [3, 23], [45, 46], [35, 47], [37, 48]].map(([eventMs, publishedMs]) => ({ eventMs, publishedMs }));
  const { lost } = replay(late, { sizeMs: 10, delayMs: 0 });
  assert.deepEqual(lost.map((w) => [w.startMs, w.dropped]), [[30, 2]]);
});
