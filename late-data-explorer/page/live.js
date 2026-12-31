import { parseEvent } from "../src/event.js";

const URL = "https://stream.wikimedia.org/v2/stream/recentchange";

/** Read the live stream until the returned function is called. onStatus gets "open" or "lost". */
export function connectLive({ onEvent, onStatus }) {
  const source = new EventSource(URL);
  source.onopen = () => onStatus("open");
  source.onerror = () => onStatus("lost"); // the browser connects again by itself
  source.onmessage = ({ data }) => {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return; // one broken message should not stop the page
    }
    const event = parseEvent(message);
    if (event) onEvent(event);
  };
  return () => source.close();
}
