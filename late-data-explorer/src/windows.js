// Count events in fixed windows of event time, closing each window with a watermark.
//
// The watermark is the newest event time seen so far minus a delay. A window closes once the
// watermark reaches its end, and an event for a closed window is late and gets dropped. These are
// the rules of Flink's bounded-out-of-orderness watermarks with tumbling windows, except that Flink
// moves the watermark every 200 ms by default and this moves it after every event. results/flink.md
// compares the two.
//
// With allowedMs, a closed window is kept that much longer. A late event then corrects its count and
// gives a new result, and only events later than that are dropped (Flink's allowed lateness).

export class TumblingWindows {
  constructor({ sizeMs, delayMs, allowedMs = 0 }) {
    if (!(sizeMs > 0)) throw new RangeError("sizeMs must be positive");
    if (!(delayMs >= 0)) throw new RangeError("delayMs must not be negative");
    if (!(allowedMs >= 0)) throw new RangeError("allowedMs must not be negative");
    this.sizeMs = sizeMs;
    this.delayMs = delayMs;
    this.allowedMs = allowedMs;
    this.watermarkMs = -Infinity;
    this.open = new Map(); // window start -> count
    this.kept = new Map(); // the same, for closed windows that can still be corrected
  }

  /**
   * Add an event. Returns whether it was too late to count, the new result of the window it
   * corrected (or null), and the windows it closed, oldest first. The watermark then follows this
   * event, unless another one is given.
   */
  add(eventMs, watermarkMs = eventMs - this.delayMs) {
    const startMs = Math.floor(eventMs / this.sizeMs) * this.sizeMs;
    const endMs = startMs + this.sizeMs;
    const late = endMs + this.allowedMs <= this.watermarkMs;
    let corrected = null;
    if (!late) {
      const windows = endMs <= this.watermarkMs ? this.kept : this.open;
      const count = (windows.get(startMs) ?? 0) + 1;
      windows.set(startMs, count);
      if (windows === this.kept) corrected = { startMs, endMs, count };
    }
    return { startMs, late, corrected, closed: this.advance(watermarkMs) };
  }

  /** Move the watermark, never back, and return the windows this closes, oldest first. */
  advance(watermarkMs) {
    if (watermarkMs <= this.watermarkMs) return [];
    this.watermarkMs = watermarkMs;
    const closed = [...this.open]
      .filter(([start]) => start + this.sizeMs <= this.watermarkMs)
      .sort(([a], [b]) => a - b)
      .map(([start, count]) => ({ startMs: start, endMs: start + this.sizeMs, count }));
    for (const window of closed) {
      this.open.delete(window.startMs);
      this.kept.set(window.startMs, window.count);
    }
    for (const start of this.kept.keys()) {
      if (start + this.sizeMs + this.allowedMs <= this.watermarkMs) this.kept.delete(start);
    }
    return closed;
  }
}
