import assert from "node:assert/strict";
import test from "node:test";
import { RecentEvents } from "../src/buffer.js";

const times = (buffer) => buffer.list().map((e) => e.publishedMs);

test("forgets events older than the limit", () => {
  const buffer = new RecentEvents(10);
  for (const publishedMs of [0, 5, 10, 16]) buffer.add({ publishedMs });
  assert.deepEqual(times(buffer), [10, 16]);
});

test("a list taken earlier does not change", () => {
  const buffer = new RecentEvents(10);
  buffer.add({ publishedMs: 0 });
  const before = buffer.list();
  buffer.add({ publishedMs: 100 });
  assert.equal(before.length, 1);
  assert.deepEqual(times(buffer), [100]);
});
