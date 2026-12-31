import assert from "node:assert/strict";
import test from "node:test";
import { linear, ticks } from "../page/scale.js";

test("linear maps both ends, in either direction", () => {
  const y = linear([0, 10], [200, 0]);
  assert.deepEqual([y(0), y(5), y(10)], [200, 100, 0]);
  assert.equal(linear([3, 3], [0, 100])(3), 0);
});

test("ticks are round and always reach the largest value", () => {
  assert.deepEqual(ticks(44), [0, 20, 40, 60]);
  assert.deepEqual(ticks(0.3), [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(ticks(100), [0, 50, 100]);
  for (const max of [0.07, 1, 7.4, 13, 99, 1234]) assert.ok(ticks(max).at(-1) >= max);
  assert.deepEqual(ticks(0), [0, 1]);
});
