// Compare recordings from different hours, one row each.
//   node scripts/compare-hours.js recordings
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fromCsv } from "../src/recording.js";
import { summarise } from "../src/summary.js";

const MIN_SPAN_MS = 240_000; // shorter recordings see fewer late events, so they are not comparable
const MAX_GAP_MS = 5_000; // dozens of events are published every second, so a gap means some were lost
const folder = process.argv[2];
if (!folder) throw new Error("give the folder that holds the recordings");
const everySecond = Array.from({ length: 61 }, (_, i) => i * 1000);

const files = readdirSync(folder, { recursive: true }).filter((f) => f.endsWith(".csv"));
const all = files.map((file) => ({
  file,
  ...summarise(fromCsv(readFileSync(join(folder, file), "utf8")), { sizeMs: 10_000, delaysMs: everySecond }),
}));
const problem = (r) =>
  r.spanMs < MIN_SPAN_MS ? `shorter than ${MIN_SPAN_MS / 60_000} minutes` : r.largestGapMs > MAX_GAP_MS ? "has a gap" : null;
const rows = all.filter((r) => !problem(r)).sort((a, b) => a.startMs - b.startMs);

const percent = (share) => `${(100 * share).toFixed(2)}%`;
console.log("| Start (UTC) | Events per second | 99% are at most this late (s) | Dropped, 5 s wait | Wrong windows, 5 s wait | Longest wait with a wrong window (s) |");
console.log("|---|---|---|---|---|---|");
for (const r of rows) {
  const at5 = r.waits[5];
  console.log(`| ${new Date(r.startMs).toISOString().slice(0, 16).replace("T", " ")} | ${r.perSecond.toFixed(1)} | ${r.late99Ms / 1000} | ${percent(at5.droppedShare)} | ${at5.wrongWindows} of ${at5.closedWindows} | ${r.longestWrongMs === null ? "none" : r.longestWrongMs / 1000} |`);
}
console.log(`\n${rows.length} recordings of 10-second windows.`);
for (const r of all.filter(problem)) console.log(`Left out, ${problem(r)}: ${r.file}`);
