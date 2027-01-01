// Events with a time in the future, as sent by a device whose clock is wrong.
//
// The watermark follows the newest event time, so one such event moves it ahead for good, and the
// normal events after it count as late.

/** A copy of the events with one more in the middle, whose time is aheadMs after it was published. */
export function addFutureEvent(events, aheadMs) {
  const index = Math.floor(events.length / 2);
  const { publishedMs, type, wiki, bot } = events[index];
  const eventMs = Math.floor(publishedMs / 1000) * 1000 + aheadMs; // whole seconds, like the others
  return events.toSpliced(index, 0, { eventMs, publishedMs, type, wiki, bot, added: true });
}

/** Set aside events whose time is more than maxAheadMs after they were published. */
export function setAsideFuture(events, maxAheadMs) {
  const isFuture = (e) => e.eventMs - e.publishedMs > maxAheadMs;
  return { kept: events.filter((e) => !isFuture(e)), setAside: events.filter(isFuture) };
}
