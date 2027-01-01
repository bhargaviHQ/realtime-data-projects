import { replay } from "./replay.js";

/** Replay the same events once per delay, to compare what each delay costs. */
export function sweep(events, { sizeMs, delaysMs, allowedMs = 0 }) {
  return delaysMs.map((delayMs) => {
    const r = replay(events, { sizeMs, delayMs, allowedMs });
    const windows = r.closed.length + r.lost.length;
    return {
      delayMs,
      droppedEvents: r.droppedEvents,
      droppedShare: r.droppedShare,
      wrongWindows: r.wrongWindows,
      closedWindows: r.closed.length,
      lostWindows: r.lost.length,
      wrongShare: windows ? (r.wrongWindows + r.lost.length) / windows : NaN, // lost ones are wrong too
      medianWaitMs: r.medianWaitMs,
    };
  });
}
