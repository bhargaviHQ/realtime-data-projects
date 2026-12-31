import { TumblingWindows } from "./windows.js";

/** What every window counted and dropped, including windows still open at the end. Oldest first. */
export function windowTotals(events, { sizeMs, delayMs }) {
  const windows = new TumblingWindows({ sizeMs, delayMs });
  const totals = new Map();
  for (const { eventMs } of events) {
    const { startMs, late } = windows.add(eventMs);
    const total = totals.get(startMs) ?? { startMs, counted: 0, dropped: 0 };
    total[late ? "dropped" : "counted"]++;
    totals.set(startMs, total);
  }
  return [...totals.values()].sort((a, b) => a.startMs - b.startMs);
}
