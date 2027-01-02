// Read server-sent events from text that arrives in arbitrary pieces.
// Only the data field is returned. lastId is the id to send when connecting again, so that the
// stream goes on where it stopped.

export class SseParser {
  #rest = "";
  #data = [];
  #id = null;
  lastId = null;

  /** Add a piece of text and return the data of every event it completes. */
  push(text) {
    const lines = (this.#rest + text).split("\n");
    this.#rest = lines.pop();
    const complete = [];
    for (const raw of lines) {
      const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      if (line === "") {
        if (this.#data.length) complete.push(this.#data.join("\n"));
        this.lastId = this.#id; // only once the event is complete
        this.#data = [];
      } else if (line.startsWith("id:")) {
        this.#id = line.slice(line[3] === " " ? 4 : 3);
      } else if (line.startsWith("data:")) {
        this.#data.push(line.slice(line[5] === " " ? 6 : 5));
      }
    }
    return complete;
  }
}
