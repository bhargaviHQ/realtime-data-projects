import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { lost, repeated, states } from "../page/replay.js";

const read = (name) => JSON.parse(readFileSync(new URL(`../results/${name}.json`, import.meta.url), "utf8"));
const { count, designs } = read("designs");
const results = read("crashes");

test("every replay ends with what the database really held", () => {
  assert.ok(results.length > 20);
  for (const result of results) {
    const { table } = states(result, { count, upsert: designs[result.design].upsert }).at(-1);
    const name = `${result.design}, crash after ${result.crash_after}`;
    assert.deepEqual(lost(table), result.lost, name);
    assert.deepEqual(repeated(table), result.repeated, name);
  }
});

test("a crash forgets what was in memory and keeps what was saved", () => {
  const result = results.find((r) => r.design === "rows-first" && r.crash_after === "write half of the rows");
  const all = states(result, { count, upsert: false });
  const crash = all.findIndex((s) => s.kind === "crash");
  assert.equal(all[crash - 1].inHand.length, 10);
  assert.equal(all[crash - 1].unsaved.length, 5);
  assert.deepEqual([all[crash].inHand, all[crash].unsaved], [[], []]);
  assert.equal(all[crash].position, all[crash - 1].position);
  assert.deepEqual(all[crash].table, all[crash - 1].table);
});

test("the new worker reads from the saved position", () => {
  for (const result of results.filter((r) => r.crash_after && r.after.length)) {
    const all = states(result, { count, upsert: false });
    const restart = all.findIndex((s) => s.kind === "restart");
    assert.equal(all[restart + 1].inHand[0], all[restart].position);
  }
});
