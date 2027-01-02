import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { listen } from "../src/listen.js";

const event = (n) => `id: ${n}\ndata: {"meta":{"id":"m${n}"},"n":${n}}\n\n`;

async function serve(t, answer) {
  const asked = [];
  const server = createServer((request, response) => {
    asked.push(request.headers["last-event-id"]);
    answer(response, asked.length);
  }).listen(0, "127.0.0.1");
  await new Promise((ready) => server.once("listening", ready));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return { url: `http://127.0.0.1:${server.address().port}`, asked };
}

test("goes on after the connection breaks, without repeating events", async (t) => {
  const { url, asked } = await serve(t, (response, time) => {
    if (time === 1) {
      response.write(event(1) + event(2) + "id: 3\ndata: {\"half");
      setTimeout(() => response.destroy(), 50); // as a dropped connection, not a clean end
    } else {
      response.write(event(2) + event(3)); // the server repeats one
    }
  });
  const got = [];
  const result = await listen(url, { ms: 600, retryMs: 10, onMessage: (m) => got.push(m.n) });
  assert.deepEqual(got, [1, 2, 3]);
  assert.deepEqual(asked, [undefined, "2"]);
  assert.equal(result.reconnects, 1);
});

test("keeps trying when the server answers with an error", async (t) => {
  const { url } = await serve(t, (response, time) => {
    if (time < 3) response.writeHead(503).end();
    else response.write(event(1));
  });
  const got = [];
  const result = await listen(url, { ms: 600, retryMs: 10, onMessage: (m) => got.push(m.n) });
  assert.deepEqual(got, [1]);
  assert.equal(result.problem, "the stream answered 503");
});
