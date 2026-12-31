import assert from "node:assert/strict";
import test from "node:test";
import { lateness, percentile } from "../src/stats.js";

test("percentile uses the nearest rank", () => {
  const values = [40, 10, 30, 20];
  assert.equal(percentile(values, 0), 10);
  assert.equal(percentile(values, 50), 20);
  assert.equal(percentile(values, 51), 30);
  assert.equal(percentile(values, 100), 40);
  assert.ok(Number.isNaN(percentile([], 50)));
});

test("lateness compares with the newest event so far, not the previous one", () => {
  const events = [5, 9, 7, 6, 10].map((eventMs) => ({ eventMs }));
  assert.deepEqual(lateness(events), [0, 0, 2, 3, 0]);
});
