// Run a recording through the windows and compare what they gave with what they should have given.
//
// The time a window closes is taken from publishedMs of the event that closed it. Both times then
// come from Wikimedia's clocks, so the clock of the recording computer does not matter; the network
// time to the reader is left out.

import { percentile } from "./stats.js";
import { TumblingWindows } from "./windows.js";

export function replay(events, { sizeMs, delayMs }) {
  const windows = new TumblingWindows({ sizeMs, delayMs });
  const dropped = new Map(); // window start -> late events
  const closed = [];
  const isLate = []; // one entry per event, in arrival order
  for (const event of events) {
    const result = windows.add(event.eventMs);
    isLate.push(result.late);
    if (result.late) dropped.set(result.startMs, (dropped.get(result.startMs) ?? 0) + 1);
    for (const window of result.closed) closed.push({ ...window, waitMs: event.publishedMs - window.endMs });
  }
  const droppedEvents = [...dropped.values()].reduce((a, b) => a + b, 0);
  return {
    events: events.length,
    isLate,
    droppedEvents,
    droppedShare: events.length ? droppedEvents / events.length : NaN,
    closed: closed.map((w) => ({ ...w, dropped: dropped.get(w.startMs) ?? 0 })),
    wrongWindows: closed.filter((w) => dropped.has(w.startMs)).length,
    stillOpen: windows.open.size,
    medianWaitMs: percentile(closed.map((w) => w.waitMs), 50),
  };
}
