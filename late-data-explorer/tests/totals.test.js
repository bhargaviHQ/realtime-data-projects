import assert from "node:assert/strict";
import test from "node:test";
import { windowTotals } from "../src/totals.js";

test("covers open windows and windows that only had late events", () => {
  const events = [25, 12, 26, 3].map((eventMs) => ({ eventMs }));
  assert.deepEqual(windowTotals(events, { sizeMs: 10, delayMs: 0 }), [
    { startMs: 0, counted: 0, dropped: 1, results: 0 },
    { startMs: 10, counted: 0, dropped: 1, results: 0 },
    { startMs: 20, counted: 2, dropped: 0, results: 1 },
  ]);
});

test("counts a result for closing and one for each correction", () => {
  const events = [5, 12, 8, 7, 30, 6].map((eventMs) => ({ eventMs }));
  const [first] = windowTotals(events, { sizeMs: 10, delayMs: 0, allowedMs: 15 });
  assert.deepEqual(first, { startMs: 0, counted: 3, dropped: 1, results: 3 });
});
