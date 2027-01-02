// Write results/sample.md from the recording in data/, so no number in it is typed by hand.
//   node scripts/report.js           # write the file
//   node scripts/report.js --check   # fail if the file is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { addFutureEvent, setAsideFuture } from "../src/future.js";
import { fromCsv } from "../src/recording.js";
import { replay } from "../src/replay.js";
import { holdBack } from "../src/sources.js";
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
const furthestAhead = events.reduce((max, e) => Math.max(max, e.eventMs - e.publishedMs), -Infinity);
const futureRow = (label, input) => {
  const r = replay(input, { sizeMs: SIZE_MS, delayMs: 5000 });
  return `| ${label} | ${r.droppedEvents} (${percent(r.droppedShare)}) | ${r.lost.length} of ${r.closed.length + r.lost.length} |`;
};
lines.push(
  "## One event from the future",
  "",
  "One more event is added in the middle of the sample, with a time ahead of its publishing time. The wait is 5 seconds. A window is lost if it gives no result at all.",
  "",
  "| Added event | Events dropped | Windows lost |",
  "|---|---|---|",
  futureRow("none", events),
  ...[[10, "10 seconds ahead"], [60, "1 minute ahead"], [600, "10 minutes ahead"], [3600, "1 hour ahead"]].map(([s, label]) =>
    futureRow(label, addFutureEvent(events, s * 1000))),
  futureRow("1 hour ahead, with events over 10 seconds ahead set aside", setAsideFuture(addFutureEvent(events, 3_600_000), 10_000).kept),
  "",
  furthestAhead <= 0
    ? "No event in the sample itself has a time after it was published."
    : `The furthest ahead any event in the sample itself is: ${seconds(furthestAhead)} s.`,
  "",
);
const HELD = holdBack(events, 1, 60_000);
const quietRow = (label, options) => {
  const r = replay(HELD, { sizeMs: SIZE_MS, delayMs: 5000, ...options });
  return `| ${label} | ${r.droppedEvents} (${percent(r.droppedShare)}) | ${r.wrongWindows + r.lost.length} of ${r.closed.length + r.lost.length} | ${seconds(r.medianWaitMs)} | ${seconds(r.longestWaitMs)} |`;
};
lines.push(
  "## One source goes quiet",
  "",
  "The stream is split into four sources: Commons, Wikidata, English Wikipedia and all others. From the middle of the sample, Wikidata's events are held back for one minute and then arrive together. The wait is 5 seconds.",
  "",
  "| Watermark | Events dropped | Windows wrong | Median time to a result (s) | Longest (s) |",
  "|---|---|---|---|---|",
  quietRow("one for the whole stream", {}),
  quietRow("one per source", { perSource: true }),
  ...[30, 10, 5].map((s) => quietRow(`one per source, left out after ${s} s of quiet`, { perSource: true, idleMs: s * 1000 })),
  quietRow("one per source, left out after 10 s of quiet, results corrected for 60 s", { perSource: true, idleMs: 10_000, allowedMs: 60_000 }),
  "",
);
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
