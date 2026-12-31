// Recordings are CSV, one event per line, in the order the events arrived.

const HEADER = "event_ms,published_ms,type,wiki,bot";

export const toCsv = (events) =>
  [HEADER, ...events.map((e) => [e.eventMs, e.publishedMs, e.type, e.wiki, e.bot ? 1 : 0].join(","))].join("\n") + "\n";

export function fromCsv(text) {
  const [header, ...lines] = text.trimEnd().split("\n");
  if (header !== HEADER) throw new Error(`not a recording: expected the header ${HEADER}`);
  return lines.map((line, i) => {
    const [eventMs, publishedMs, type, wiki, bot, ...extra] = line.split(",");
    if (bot === undefined || extra.length) throw new Error(`line ${i + 2}: expected 5 fields`);
    return { eventMs: Number(eventMs), publishedMs: Number(publishedMs), type, wiki, bot: bot === "1" };
  });
}
