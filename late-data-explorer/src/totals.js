import { SourceWatermarks, sourceOf } from "./sources.js";
import { TumblingWindows } from "./windows.js";

/**
 * What every window counted and dropped in the end, and how many results it gave, including windows
 * still open at the end, which give theirs when the stream stops. Oldest first.
 */
export function windowTotals(events, { sizeMs, delayMs, allowedMs = 0, perSource = false, idleMs = Infinity }) {
  const windows = new TumblingWindows({ sizeMs, delayMs, allowedMs });
  const sources = perSource ? new SourceWatermarks({ delayMs, idleMs }) : null;
  const totals = new Map();
  const total = (startMs) => {
    if (!totals.has(startMs)) totals.set(startMs, { startMs, counted: 0, dropped: 0, results: 0 });
    return totals.get(startMs);
  };
  const addResults = (closed) => closed.forEach((window) => total(window.startMs).results++);
  for (const event of events) {
    if (sources) {
      sources.tick(event.publishedMs);
      addResults(windows.advance(sources.watermarkMs));
      sources.see(sourceOf(event), event.eventMs, event.publishedMs);
    }
    const { startMs, late, corrected, closed } = windows.add(event.eventMs, sources?.watermarkMs);
    total(startMs)[late ? "dropped" : "counted"]++;
    if (corrected) total(startMs).results++;
    addResults(closed);
  }
  for (const startMs of windows.open.keys()) total(startMs).results++;
  return [...totals.values()].sort((a, b) => a.startMs - b.startMs);
}
