// Record the live stream to a CSV file.
//   node scripts/record.js --seconds 300 --out recordings/today.csv
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { parseEvent } from "../src/event.js";
import { toCsv } from "../src/recording.js";
import { SseParser } from "../src/sse.js";

const URL = "https://stream.wikimedia.org/v2/stream/recentchange";
// Wikimedia asks automated clients to say what they are.
const USER_AGENT = "realtime-data-projects recorder (https://github.com/bhargaviHQ/realtime-data-projects)";
const { values } = parseArgs({
  options: { seconds: { type: "string", default: "60" }, out: { type: "string", default: "recordings/latest.csv" } },
});
const seconds = Number(values.seconds);
if (!(seconds > 0)) throw new Error("--seconds must be a positive number");

const stop = AbortSignal.timeout(seconds * 1000);
const events = [];
let skipped = 0;
let endedEarly = true;
try {
  const response = await fetch(URL, { headers: { accept: "text/event-stream", "user-agent": USER_AGENT }, signal: stop });
  if (!response.ok) throw new Error(`the stream answered ${response.status}`);
  const parser = new SseParser();
  for await (const text of response.body.pipeThrough(new TextDecoderStream())) {
    for (const data of parser.push(text)) {
      const event = parseEvent(JSON.parse(data));
      if (event) events.push(event);
      else skipped++;
    }
  }
} catch (error) {
  if (!stop.aborted) throw error;
  endedEarly = false;
}

mkdirSync(dirname(values.out), { recursive: true });
writeFileSync(values.out, toCsv(events));
console.log(`${events.length} events written to ${values.out}, ${skipped} skipped`);
if (endedEarly) {
  console.error("the server closed the stream before the time was up, so the recording is short");
  process.exitCode = 1;
}
