// Turn one message of Wikimedia's recentchange stream into the few fields this project uses.
//
// eventMs:     when the change happened (whole seconds in the source)
// publishedMs: when Wikimedia put it on the stream
//
// Usernames, page titles and comments are left out on purpose: nothing here needs them.

export function parseEvent(message) {
  if (message?.meta?.domain === "canary") return null; // test events Wikimedia sends itself
  const eventMs = message?.timestamp * 1000;
  const publishedMs = Date.parse(message?.meta?.dt);
  if (!Number.isFinite(eventMs) || !Number.isFinite(publishedMs)) return null;
  return {
    eventMs,
    publishedMs,
    type: message.type ?? "unknown",
    wiki: message.wiki ?? "unknown",
    bot: message.bot === true,
  };
}
