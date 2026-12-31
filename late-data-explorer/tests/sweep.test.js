import assert from "node:assert/strict";
import test from "node:test";
import { sweep } from "../src/sweep.js";

const events = [[1, 2], [12, 13], [8, 14], [25, 26]].map(([eventMs, publishedMs]) => ({ eventMs, publishedMs }));

test("gives one row per delay, in the order asked for", () => {
  const rows = sweep(events, { sizeMs: 10, delaysMs: [5, 0] });
  assert.deepEqual(rows.map((r) => [r.delayMs, r.droppedEvents, r.wrongShare]), [[5, 0, 0], [0, 1, 0.5]]);
});

test("has no share of wrong windows when none has closed", () => {
  const [row] = sweep(events, { sizeMs: 10, delaysMs: [1000] });
  assert.equal(row.closedWindows, 0);
  assert.ok(Number.isNaN(row.wrongShare));
});
