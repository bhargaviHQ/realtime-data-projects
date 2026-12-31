/** The most recent events of a live stream, by publishing time. */
export class RecentEvents {
  #events = [];

  constructor(keepMs) {
    this.keepMs = keepMs;
  }

  add(event) {
    this.#events.push(event);
    const cutoff = event.publishedMs - this.keepMs;
    let old = 0;
    while (this.#events[old].publishedMs < cutoff) old++;
    if (old) this.#events.splice(0, old);
  }

  /** A copy, so that a chart being drawn does not change under it. */
  list() {
    return [...this.#events];
  }
}
