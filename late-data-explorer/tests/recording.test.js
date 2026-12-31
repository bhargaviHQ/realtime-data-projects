import assert from "node:assert/strict";
import test from "node:test";
import { fromCsv, toCsv } from "../src/recording.js";

const events = [
  { eventMs: 1000, publishedMs: 1500, type: "edit", wiki: "enwiki", bot: false },
  { eventMs: 0, publishedMs: 1600, type: "log", wiki: "dewiki", bot: true },
];

test("reads back what it wrote, in the same order", () => {
  assert.deepEqual(fromCsv(toCsv(events)), events);
  assert.deepEqual(fromCsv(toCsv([])), []);
});

test("rejects other files and broken lines", () => {
  assert.throws(() => fromCsv("a,b\n1,2\n"), /not a recording/);
  assert.throws(() => fromCsv(toCsv(events) + "1,2,edit\n"), /line 4/);
});
