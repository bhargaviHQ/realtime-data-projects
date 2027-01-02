// The settings live in the address, so a link opens the same view.

const LIMITS = {
  window: { min: 5, max: 60, step: 5, start: 10 },
  wait: { min: 0, max: 60, step: 1, start: 5 },
  correct: { min: 0, max: 60, step: 5, start: 0 },
  future: { min: 0, max: 1, step: 1, start: 0 }, // 1 adds an event from the future
  guard: { min: 0, max: 1, step: 1, start: 0 }, // 1 sets such events aside
  held: { min: 0, max: 1, step: 1, start: 0 }, // 1 holds Wikidata back for a minute
  sources: { min: 0, max: 2, step: 1, start: 0 }, // one watermark, one per source, or that without quiet ones
};

function read(params, name) {
  const { min, max, step, start } = LIMITS[name];
  const value = Number(params.get(name) ?? start);
  if (!Number.isFinite(value)) return start;
  return Math.min(max, Math.max(min, Math.round(value / step) * step));
}

export function fromAddress(search) {
  const params = new URLSearchParams(search);
  return {
    window: read(params, "window"),
    wait: read(params, "wait"),
    correct: read(params, "correct"),
    future: read(params, "future"),
    guard: read(params, "guard"),
    held: read(params, "held"),
    sources: read(params, "sources"),
    source: params.get("source") === "live" ? "live" : "sample",
  };
}

export const toAddress = (settings) => `?${new URLSearchParams(settings)}`;
