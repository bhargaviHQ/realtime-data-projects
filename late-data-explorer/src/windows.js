// Count events in fixed windows of event time, closing each window with a watermark.
//
// The watermark is the newest event time seen so far minus a delay. A window closes once the
// watermark reaches its end, and an event for a closed window is late and gets dropped. These are
// the rules of Flink's bounded-out-of-orderness watermarks with tumbling windows, except that Flink
// moves the watermark every 200 ms by default and this moves it after every event. results/flink.md
// compares the two.

export class TumblingWindows {
  constructor({ sizeMs, delayMs }) {
    if (!(sizeMs > 0)) throw new RangeError("sizeMs must be positive");
    if (!(delayMs >= 0)) throw new RangeError("delayMs must not be negative");
    this.sizeMs = sizeMs;
    this.delayMs = delayMs;
    this.watermarkMs = -Infinity;
    this.open = new Map(); // window start -> count
  }

  /** Add an event. Returns whether it was late, and the windows it closed, oldest first. */
  add(eventMs) {
    const startMs = Math.floor(eventMs / this.sizeMs) * this.sizeMs;
    const late = startMs + this.sizeMs <= this.watermarkMs;
    if (!late) this.open.set(startMs, (this.open.get(startMs) ?? 0) + 1);

    const watermarkMs = eventMs - this.delayMs;
    if (watermarkMs <= this.watermarkMs) return { startMs, late, closed: [] }; // nothing can close
    this.watermarkMs = watermarkMs;
    const closed = [...this.open]
      .filter(([start]) => start + this.sizeMs <= this.watermarkMs)
      .sort(([a], [b]) => a - b)
      .map(([start, count]) => ({ startMs: start, endMs: start + this.sizeMs, count }));
    for (const window of closed) this.open.delete(window.startMs);
    return { startMs, late, closed };
  }
}
