import { replay } from "./replay.js";

/** Replay the same events once per delay, to compare what each delay costs. */
export function sweep(events, { sizeMs, delaysMs, allowedMs = 0 }) {
  return delaysMs.map((delayMs) => {
    const r = replay(events, { sizeMs, delayMs, allowedMs });
    return {
      delayMs,
      droppedEvents: r.droppedEvents,
      droppedShare: r.droppedShare,
      wrongWindows: r.wrongWindows,
      closedWindows: r.closed.length,
      wrongShare: r.closed.length ? r.wrongWindows / r.closed.length : NaN,
      medianWaitMs: r.medianWaitMs,
    };
  });
}
