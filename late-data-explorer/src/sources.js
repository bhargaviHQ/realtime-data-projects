// One watermark per source, as Flink keeps one per Kafka partition.
//
// The stream is split by wiki. The watermark of the whole stream is then the lowest of the sources'
// watermarks, so nothing closes before every source has reached that time. A source that says
// nothing holds everything up, unless it is left out after being quiet for idleMs.

export const SOURCES = ["commonswiki", "wikidatawiki", "enwiki", "other"];

export const sourceOf = ({ wiki }) => {
  const index = SOURCES.indexOf(wiki);
  return index < 0 ? SOURCES.length - 1 : index;
};

export class SourceWatermarks {
  constructor({ count = SOURCES.length, delayMs, idleMs = Infinity }) {
    this.delayMs = delayMs;
    this.idleMs = idleMs;
    this.sources = Array.from({ length: count }, () => ({ newestMs: -Infinity, seenMs: null, idle: false }));
  }

  /** Time has passed: leave out the sources that have been quiet for longer than idleMs. */
  tick(nowMs) {
    for (const source of this.sources) {
      source.seenMs ??= nowMs;
      if (nowMs - source.seenMs > this.idleMs) source.idle = true;
    }
  }

  see(index, eventMs, nowMs) {
    const source = this.sources[index];
    source.newestMs = Math.max(source.newestMs, eventMs);
    source.seenMs = nowMs;
    source.idle = false;
  }

  /** The watermark of the whole stream. It can be lower than before; windows ignore that. */
  get watermarkMs() {
    const active = this.sources.filter((s) => !s.idle);
    return active.length ? Math.min(...active.map((s) => s.newestMs)) - this.delayMs : -Infinity;
  }
}

/**
 * Hold back one source's events from the middle of a recording for some time, and deliver them all
 * at once after it, as a device does that was offline.
 */
export function holdBack(events, index, ms) {
  const fromMs = events[Math.floor(events.length / 2)].publishedMs;
  const untilMs = fromMs + ms;
  const isHeld = (e) => sourceOf(e) === index && e.publishedMs >= fromMs && e.publishedMs < untilMs;
  const held = events.filter(isHeld).map((e) => ({ ...e, publishedMs: untilMs }));
  const others = events.filter((e) => !isHeld(e));
  const after = others.findIndex((e) => e.publishedMs >= untilMs);
  return others.toSpliced(after < 0 ? others.length : after, 0, ...held);
}
