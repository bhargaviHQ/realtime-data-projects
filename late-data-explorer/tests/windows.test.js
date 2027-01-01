import assert from "node:assert/strict";
import test from "node:test";
import { TumblingWindows } from "../src/windows.js";

test("closes a window when an event reaches its end", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 0 });
  assert.deepEqual(windows.add(1).closed, []);
  assert.deepEqual(windows.add(9).closed, []);
  assert.deepEqual(windows.add(10).closed, [{ startMs: 0, endMs: 10, count: 2 }]);
});

test("drops an event whose window has closed", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 0 });
  windows.add(10);
  assert.equal(windows.add(9).late, true);
  assert.equal(windows.add(10).late, false);
});

test("an event out of order but inside an open window is not late", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 0 });
  windows.add(8);
  assert.equal(windows.add(2).late, false);
});

test("the delay keeps the window open for exactly that long", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 5 });
  windows.add(14);
  assert.equal(windows.add(9).late, false);
  assert.deepEqual(windows.add(15).closed, [{ startMs: 0, endMs: 10, count: 1 }]);
  assert.equal(windows.add(9).late, true);
});

test("one jump forward closes several windows, oldest first", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 20 });
  windows.add(15);
  windows.add(5);
  assert.deepEqual(windows.add(100).closed.map((w) => w.startMs), [0, 10]);
});

test("refuses sizes and delays that make no sense", () => {
  assert.throws(() => new TumblingWindows({ sizeMs: 0, delayMs: 0 }), RangeError);
  assert.throws(() => new TumblingWindows({ sizeMs: 10, delayMs: -1 }), RangeError);
});

test("a late event corrects a closed window while that is allowed", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 0, allowedMs: 5 });
  windows.add(1);
  windows.add(14);
  assert.deepEqual(windows.add(9).corrected, { startMs: 0, endMs: 10, count: 2 });
  assert.deepEqual(windows.add(8).corrected, { startMs: 0, endMs: 10, count: 3 });
  windows.add(15);
  const last = windows.add(7);
  assert.equal(last.corrected, null);
  assert.equal(last.late, true);
});

test("an event in time does not correct anything", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 0, allowedMs: 5 });
  assert.equal(windows.add(8).corrected, null);
  assert.equal(windows.add(2).corrected, null);
});

test("windows that can no longer be corrected are forgotten", () => {
  const windows = new TumblingWindows({ sizeMs: 10, delayMs: 0, allowedMs: 5 });
  for (let time = 0; time < 1000; time += 5) windows.add(time);
  assert.ok(windows.kept.size <= 1);
});
