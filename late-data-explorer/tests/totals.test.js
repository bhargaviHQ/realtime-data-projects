import assert from "node:assert/strict";
import test from "node:test";
import { windowTotals } from "../src/totals.js";

test("covers open windows and windows that only had late events", () => {
  const events = [25, 12, 26, 3].map((eventMs) => ({ eventMs }));
  assert.deepEqual(windowTotals(events, { sizeMs: 10, delayMs: 0 }), [
    { startMs: 0, counted: 0, dropped: 1 },
    { startMs: 10, counted: 0, dropped: 1 },
    { startMs: 20, counted: 2, dropped: 0 },
  ]);
});
