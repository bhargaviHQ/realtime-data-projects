// Record the live stream to a CSV file.
//   node scripts/record.js --seconds 300 --out recordings/today.csv
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { parseEvent } from "../src/event.js";
import { listen } from "../src/listen.js";
import { toCsv } from "../src/recording.js";

const URL = "https://stream.wikimedia.org/v2/stream/recentchange";
// Wikimedia asks automated clients to say what they are.
const USER_AGENT = "realtime-data-projects recorder (https://github.com/bhargaviHQ/realtime-data-projects)";
const { values } = parseArgs({
  options: { seconds: { type: "string", default: "60" }, out: { type: "string", default: "recordings/latest.csv" } },
});
const seconds = Number(values.seconds);
if (!(seconds > 0)) throw new Error("--seconds must be a positive number");

const events = [];
let skipped = 0;
const { reconnects, problem } = await listen(URL, {
  ms: seconds * 1000,
  headers: { "user-agent": USER_AGENT },
  onMessage: (message) => {
    const event = parseEvent(message);
    if (event) events.push(event);
    else skipped++;
  },
});

mkdirSync(dirname(values.out), { recursive: true });
writeFileSync(values.out, toCsv(events));
console.log(`${events.length} events written to ${values.out}, ${skipped} skipped`);
if (reconnects) console.log(`connected again ${reconnects} times, last because: ${problem}`);
if (!events.length) process.exitCode = 1;
