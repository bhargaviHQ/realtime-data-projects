// Write results/sample.md from the recording in data/, so no number in it is typed by hand.
//   node scripts/report.js           # write the file
//   node scripts/report.js --check   # fail if the file is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { fromCsv } from "../src/recording.js";
import { replay } from "../src/replay.js";
import { lateness, percentile } from "../src/stats.js";
import { sweep } from "../src/sweep.js";

const OUT = new URL("../results/sample.md", import.meta.url);
const events = fromCsv(readFileSync(new URL("../data/sample.csv", import.meta.url), "utf8"));
const seconds = (ms) => (ms / 1000).toFixed(1);
const percent = (share) => `${(100 * share).toFixed(2)}%`;
const SIZE_MS = 10_000;

const behind = lateness(events);
const first = events[0].publishedMs;
const last = events.at(-1).publishedMs;

const everySecond = Array.from({ length: 61 }, (_, i) => i * 1000);
const longestWrong = sweep(events, { sizeMs: SIZE_MS, delaysMs: everySecond }).findLast((r) => r.wrongWindows > 0).delayMs;

const lines = [
  "# Results on the sample recording",
  "",
  "Written by `npm run report`; do not edit by hand.",
  "",
  `${events.length} events over ${seconds(last - first)} seconds, starting ${new Date(first).toISOString()}.`,
  "",
  "## How late events are",
  "",
  "Seconds behind the newest event time seen so far.",
  "",
  "| Events | Median | 90% | 99% | 99.9% | Largest |",
  "|---|---|---|---|---|---|",
  `| ${events.length} | ${[50, 90, 99, 99.9, 100].map((p) => seconds(percentile(behind, p))).join(" | ")} |`,
  "",
  `## What each delay costs, with ${SIZE_MS / 1000}-second windows`,
  "",
  "A window is wrong if at least one of its events was dropped. The wait is the time from the end of a window to its result.",
  "",
  "| Delay (s) | Events dropped | Wrong windows | Median wait (s) |",
  "|---|---|---|---|",
  ...sweep(events, { sizeMs: SIZE_MS, delaysMs: [0, 1, 2, 5, 10, 20, 30, 60].map((s) => s * 1000) }).map(
    (r) =>
      `| ${r.delayMs / 1000} | ${r.droppedEvents} (${percent(r.droppedShare)}) | ${r.wrongWindows} of ${r.closedWindows} | ${seconds(r.medianWaitMs)} |`,
  ),
  "",
  `The longest wait that still left a wrong window, in steps of one second up to 60: ${longestWrong / 1000} s.`,
  "",
  "## Correcting results instead of waiting",
  "",
  "Every window gives its first result after a wait of 5 seconds. Late events may then correct it for some time, and each one gives a new result.",
  "",
  "| Corrected for (s) | Events dropped | Windows wrong in the end | Windows corrected | Extra results |",
  "|---|---|---|---|---|",
  ...[0, 5, 10, 30, 60].map((allowed) => {
    const r = replay(events, { sizeMs: SIZE_MS, delayMs: 5000, allowedMs: allowed * 1000 });
    return `| ${allowed} | ${r.droppedEvents} | ${r.wrongWindows} of ${r.closed.length} | ${r.correctedWindows} | ${r.corrections} |`;
  }),
  "",
];
const text = lines.join("\n");

if (process.argv.includes("--check")) {
  if (readFileSync(OUT, "utf8") !== text) {
    console.error("results/sample.md is out of date: run npm run report");
    process.exit(1);
  }
  console.log("results/sample.md is up to date");
} else {
  writeFileSync(OUT, text);
  console.log(text);
}
