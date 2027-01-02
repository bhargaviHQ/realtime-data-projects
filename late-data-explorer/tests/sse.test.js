import assert from "node:assert/strict";
import test from "node:test";
import { SseParser } from "../src/sse.js";

const text = ':ok\n\nevent: message\nid: [1]\ndata: {"a":1}\n\ndata: {"b":2}\r\n\r\n';

test("gives the same events wherever the text is cut", () => {
  for (let cut = 0; cut <= text.length; cut++) {
    const parser = new SseParser();
    const events = [...parser.push(text.slice(0, cut)), ...parser.push(text.slice(cut))];
    assert.deepEqual(events, ['{"a":1}', '{"b":2}'], `cut at ${cut}`);
  }
});

test("joins several data lines and holds back an unfinished event", () => {
  const parser = new SseParser();
  assert.deepEqual(parser.push("data: one\ndata: two\n\ndata: thr"), ["one\ntwo"]);
  assert.deepEqual(parser.push("ee\n\n"), ["three"]);
});

test("remembers the id of the last complete event only", () => {
  const parser = new SseParser();
  parser.push("id: 1\ndata: a\n\nid: 2\ndata: b\n");
  assert.equal(parser.lastId, "1");
  parser.push("\n");
  assert.equal(parser.lastId, "2");
});
