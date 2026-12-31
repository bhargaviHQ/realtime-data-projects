/** Nearest-rank percentile, p from 0 to 100. NaN for an empty list. */
export function percentile(values, p) {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

/** How far each event is behind the newest event time seen up to it, in arrival order. */
export function lateness(events) {
  let newest = -Infinity;
  return events.map(({ eventMs }) => {
    newest = Math.max(newest, eventMs);
    return newest - eventMs;
  });
}
