import { lateness, percentile } from "./stats.js";
import { sweep } from "./sweep.js";

/** The numbers that describe one recording, so that recordings from different hours can be compared. */
export function summarise(events, { sizeMs, delaysMs }) {
  const spanMs = events.length ? events.at(-1).publishedMs - events[0].publishedMs : 0;
  const waits = sweep(events, { sizeMs, delaysMs });
  const longestWrong = waits.findLast((r) => r.wrongWindows > 0);
  return {
    startMs: events[0]?.publishedMs ?? NaN,
    spanMs,
    events: events.length,
    perSecond: spanMs ? events.length / (spanMs / 1000) : NaN,
    late99Ms: percentile(lateness(events), 99),
    /** The longest wait tried that still left a wrong window; null if none did. */
    longestWrongMs: longestWrong?.delayMs ?? null,
    waits,
  };
}
