import { TumblingWindows } from "./windows.js";

/**
 * What every window counted and dropped in the end, and how many results it gave, including windows
 * still open at the end, which give theirs when the stream stops. Oldest first.
 */
export function windowTotals(events, { sizeMs, delayMs, allowedMs = 0 }) {
  const windows = new TumblingWindows({ sizeMs, delayMs, allowedMs });
  const totals = new Map();
  const total = (startMs) => {
    if (!totals.has(startMs)) totals.set(startMs, { startMs, counted: 0, dropped: 0, results: 0 });
    return totals.get(startMs);
  };
  for (const { eventMs } of events) {
    const { startMs, late, corrected, closed } = windows.add(eventMs);
    total(startMs)[late ? "dropped" : "counted"]++;
    if (corrected) total(startMs).results++;
    for (const window of closed) total(window.startMs).results++;
  }
  for (const startMs of windows.open.keys()) total(startMs).results++;
  return [...totals.values()].sort((a, b) => a.startMs - b.startMs);
}
