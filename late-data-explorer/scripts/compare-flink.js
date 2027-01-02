// Compare this project's windows with Flink's, window by window, and write results/flink.md.
// Reads results/flink.csv, which the job in flink/ writes.
//   node scripts/compare-flink.js [--check]
import { readFileSync, writeFileSync } from "node:fs";
import { addFutureEvent } from "../src/future.js";
import { fromCsv } from "../src/recording.js";
import { holdBack } from "../src/sources.js";
import { windowTotals } from "../src/totals.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const events = fromCsv(read("../data/sample.csv"));
const OUT = new URL("../results/flink.md", import.meta.url);

const runs = new Map(); // "watermark,window,wait,allowed" -> Map of window start -> "counted,dropped"
for (const line of read("../results/flink.csv").trimEnd().split("\n").slice(1)) {
  const [watermark, size, wait, allowed, start, counted, dropped, results] = line.split(",");
  const key = [watermark, size, wait, allowed].join();
  if (!runs.has(key)) runs.set(key, new Map());
  runs.get(key).set(Number(start), { counted: Number(counted), dropped: Number(dropped), results: Number(results) });
}

const sum = (windows, field = "dropped") => [...windows.values()].reduce((n, w) => n + w[field], 0);
const rows = [];
const correctedRows = [];
const futureRows = [];
const heldRows = [];
const held = holdBack(events, 1, 60_000);
const withFuture = addFutureEvent(events, 3_600_000);
let compared = 0;
const different = [];
for (const [key, flink] of runs) {
  const [watermark, size, wait, allowed] = key.split(",");
  if (watermark === "timer") continue;
  const input = watermark === "future" ? withFuture : watermark.startsWith("held") ? held : events;
  const perSource = watermark.startsWith("held-sources");
  const idle = watermark.split("-")[2]; // seconds, or undefined when a quiet source is never left out
  const idleMs = idle ? idle * 1000 : Infinity;
  const ours = new Map(windowTotals(input, { sizeMs: size * 1000, delayMs: wait * 1000, allowedMs: allowed * 1000, perSource, idleMs }).map((w) => [w.startMs, w]));
  for (const start of new Set([...ours.keys(), ...flink.keys()])) {
    compared++;
    const a = ours.get(start);
    const b = flink.get(start);
    if (a?.counted !== b?.counted || a?.dropped !== b?.dropped || a?.results !== b?.results) different.push(`${key} at ${start}`);
  }
  if (input === held) {
    heldRows.push([perSource ? "one per source" : "one for the whole stream", idle ?? "never", allowed, sum(ours), sum(flink), sum(ours, "results"), sum(flink, "results")]);
    continue;
  }
  if (watermark === "future") {
    futureRows.push([wait, sum(ours), sum(flink)]);
    continue;
  }
  if (allowed !== "0") {
    correctedRows.push([wait, allowed, sum(ours), sum(flink), sum(ours, "results"), sum(flink, "results")]);
    continue;
  }
  rows.push([size, wait, sum(ours), sum(flink), sum(runs.get(`timer,${size},${wait},0`))]);
}

const text = [
  "# Comparison with Flink",
  "",
  "Written by `npm run compare-flink`; do not edit by hand. Flink 1.20.6, on the sample recording.",
  "",
  `With the watermark moved after every event, ${compared - different.length} of ${compared} windows have the same counted events, dropped events and number of results here and in Flink, over ${rows.length + correctedRows.length + futureRows.length + heldRows.length} settings.`,
  "",
  "The last column is Flink with the watermark moved every 200 ms, its default. The timer follows the publishing times in the recording, so that the result is the same on every run.",
  "",
  "| Window (s) | Wait (s) | Dropped here | Dropped by Flink, every event | Dropped by Flink, every 200 ms |",
  "|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.join(" | ")} |`),
  "",
  "## With corrections",
  "",
  "10-second windows that a late event may still correct for some time after they close (Flink's allowed lateness). A window gives one result when it closes and one more for each correction.",
  "",
  "| Wait (s) | Corrected for (s) | Dropped here | Dropped by Flink | Results here | Results from Flink |",
  "|---|---|---|---|---|---|",
  ...correctedRows.map((r) => `| ${r.join(" | ")} |`),
  "",
  "## With one event from the future",
  "",
  `The sample with one more event in the middle, whose time is an hour ahead. ${withFuture.length} events, 10-second windows.`,
  "",
  "| Wait (s) | Dropped here | Dropped by Flink |",
  "|---|---|---|",
  ...futureRows.map((r) => `| ${r.join(" | ")} |`),
  "",
  "## With a source that goes quiet",
  "",
  "Wikidata's events are held back for a minute in the middle of the sample. Flink combines the sources' watermarks with its own WatermarkOutputMultiplexer. 10-second windows, 5 seconds of waiting.",
  "",
  "| Watermark | Quiet source left out after (s) | Corrected for (s) | Dropped here | Dropped by Flink | Results here | Results from Flink |",
  "|---|---|---|---|---|---|---|",
  ...heldRows.map((r) => `| ${r.join(" | ")} |`),
  "",
].join("\n");

if (process.argv.includes("--check")) {
  if (read("../results/flink.md") !== text) {
    console.error("results/flink.md is out of date: run npm run compare-flink");
    process.exitCode = 1;
  }
} else {
  writeFileSync(OUT, text);
  console.log(text);
}
if (different.length) {
  console.error(`${different.length} windows differ from Flink:\n${different.slice(0, 10).join("\n")}`);
  process.exitCode = 1;
}
