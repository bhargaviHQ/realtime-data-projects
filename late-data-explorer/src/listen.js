import { SseParser } from "./sse.js";

/**
 * Read a stream of server-sent events for a set time and give each message to onMessage once.
 * When the connection drops, connect again and ask for what came after the last event seen. The
 * server may repeat some events then, so messages with an id seen before are left out.
 * Returns how often it had to connect again, and the last problem.
 */
export async function listen(url, { ms, headers = {}, onMessage, retryMs = 1000 }) {
  const stop = AbortSignal.timeout(ms);
  const seen = new Set();
  let lastId = null;
  let connections = 0;
  let problem = null;
  while (!stop.aborted) {
    connections++;
    try {
      const response = await fetch(url, {
        headers: { accept: "text/event-stream", ...headers, ...(lastId && { "last-event-id": lastId }) },
        signal: stop,
      });
      if (!response.ok) throw new Error(`the stream answered ${response.status}`);
      const parser = new SseParser();
      for await (const text of response.body.pipeThrough(new TextDecoderStream())) {
        for (const data of parser.push(text)) {
          const message = JSON.parse(data);
          const id = message.meta?.id;
          if (id && seen.has(id)) continue;
          seen.add(id);
          onMessage(message);
        }
        lastId = parser.lastId ?? lastId;
      }
      problem = "the server closed the connection";
    } catch (error) {
      if (stop.aborted) break;
      problem = error.cause?.message ?? error.message;
    }
    await new Promise((resolve) => setTimeout(resolve, retryMs));
  }
  return { reconnects: connections - 1, problem };
}
