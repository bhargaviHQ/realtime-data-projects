// Run a recording through the windows and compare what they gave with what they should have given.
//
// The time a window closes is taken from publishedMs of the event that closed it. Both times then
// come from Wikimedia's clocks, so the clock of the recording computer does not matter; the network
// time to the reader is left out.

import { SourceWatermarks, sourceOf } from "./sources.js";
import { percentile } from "./stats.js";
import { TumblingWindows } from "./windows.js";

/** perSource keeps one watermark per source (see sources.js) instead of one for the whole stream. */
export function replay(events, { sizeMs, delayMs, allowedMs = 0, perSource = false, idleMs = Infinity }) {
  const sources = perSource ? new SourceWatermarks({ delayMs, idleMs }) : null;
  const windows = new TumblingWindows({ sizeMs, delayMs, allowedMs });
  const dropped = new Map(); // window start -> late events
  const corrections = new Map(); // window start -> late events that were still counted
  const closed = [];
  const isLate = []; // one entry per event, in arrival order
  const isCorrection = []; // the same
  for (const event of events) {
    const close = (window) => closed.push({ ...window, waitMs: event.publishedMs - window.endMs });
    if (sources) {
      sources.tick(event.publishedMs); // a source may have gone quiet since the last event
      windows.advance(sources.watermarkMs).forEach(close);
      sources.see(sourceOf(event), event.eventMs, event.publishedMs);
    }
    const result = windows.add(event.eventMs, sources?.watermarkMs);
    isLate.push(result.late);
    isCorrection.push(result.corrected !== null);
    if (result.corrected) corrections.set(result.startMs, (corrections.get(result.startMs) ?? 0) + 1);
    if (result.late) dropped.set(result.startMs, (dropped.get(result.startMs) ?? 0) + 1);
    result.closed.forEach(close);
  }
  // Windows that never gave a result because all their events were late. Windows from before the
  // first event are left out: they were over before the recording began.
  const firstStartMs = events.length ? Math.floor(events[0].eventMs / sizeMs) * sizeMs : 0;
  const gaveResult = new Set([...closed.map((w) => w.startMs), ...windows.open.keys(), ...corrections.keys()]);
  const lost = [...dropped]
    .filter(([startMs]) => startMs >= firstStartMs && !gaveResult.has(startMs))
    .sort(([a], [b]) => a - b)
    .map(([startMs, count]) => ({ startMs, endMs: startMs + sizeMs, count: 0, corrected: 0, dropped: count, waitMs: NaN }));
  const droppedEvents = [...dropped.values()].reduce((a, b) => a + b, 0);
  return {
    events: events.length,
    isLate,
    isCorrection,
    corrections: isCorrection.filter(Boolean).length,
    droppedEvents,
    droppedShare: events.length ? droppedEvents / events.length : NaN,
    // count is the first result of the window; corrected events were added to it later
    closed: closed.map((w) => ({
      ...w,
      corrected: corrections.get(w.startMs) ?? 0,
      dropped: dropped.get(w.startMs) ?? 0,
    })),
    correctedWindows: closed.filter((w) => corrections.has(w.startMs)).length,
    wrongWindows: closed.filter((w) => dropped.has(w.startMs)).length,
    lost,
    stillOpen: windows.open.size,
    medianWaitMs: percentile(closed.map((w) => w.waitMs), 50),
    longestWaitMs: percentile(closed.map((w) => w.waitMs), 100),
  };
}
