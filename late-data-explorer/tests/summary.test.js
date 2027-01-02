import assert from "node:assert/strict";
import test from "node:test";
import { summarise } from "../src/summary.js";

const make = (pairs) => pairs.map(([eventMs, publishedMs]) => ({ eventMs, publishedMs }));
const options = { sizeMs: 10, delaysMs: [0, 2, 5, 9] };

test("describes a recording with a late event", () => {
  const s = summarise(make([[1, 1000], [12, 1500], [8, 2000], [30, 3000]]), options);
  assert.equal(s.events, 4);
  assert.equal(s.perSecond, 2);
  assert.equal(s.largestGapMs, 1000);
  assert.equal(s.late99Ms, 4);
  assert.equal(s.longestWrongMs, 2);
});

test("says when no wait left a wrong window, and copes with an empty recording", () => {
  assert.equal(summarise(make([[1, 1000], [12, 1500]]), options).longestWrongMs, null);
  const empty = summarise([], options);
  assert.equal(empty.events, 0);
  assert.ok(Number.isNaN(empty.startMs));
});
