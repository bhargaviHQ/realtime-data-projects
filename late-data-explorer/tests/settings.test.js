import assert from "node:assert/strict";
import test from "node:test";
import { fromAddress, toAddress } from "../page/settings.js";

test("a link gives back the same settings", () => {
  const settings = { window: 30, wait: 12, correct: 20, future: 1, guard: 1, held: 1, sources: 2, source: "live" };
  assert.deepEqual(fromAddress(toAddress(settings)), settings);
});

test("missing and impossible values fall back to usable ones", () => {
  assert.deepEqual(fromAddress(""), { window: 10, wait: 5, correct: 0, future: 0, guard: 0, held: 0, sources: 0, source: "sample" });
  assert.deepEqual(fromAddress("?window=7&wait=-3&source=x"), { window: 5, wait: 0, correct: 0, future: 0, guard: 0, held: 0, sources: 0, source: "sample" });
  assert.deepEqual(fromAddress("?window=999&wait=abc"), { window: 60, wait: 5, correct: 0, future: 0, guard: 0, held: 0, sources: 0, source: "sample" });
});
