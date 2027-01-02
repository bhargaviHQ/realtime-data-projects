import { RecentEvents } from "../src/buffer.js";
import { addFutureEvent, setAsideFuture } from "../src/future.js";
import { fromCsv } from "../src/recording.js";
import { replay } from "../src/replay.js";
import { holdBack } from "../src/sources.js";
import { lateness } from "../src/stats.js";
import { sweep } from "../src/sweep.js";
import { drawArrivals } from "./arrivals.js";
import { clock, percent, seconds } from "./draw.js";
import { connectLive } from "./live.js";
import { drawMissing, missingShare } from "./missing.js";
import { fromAddress, toAddress } from "./settings.js";
import { drawTradeoff } from "./tradeoff.js";

const KEEP_MS = 5 * 60_000; // live mode keeps as much as the sample holds
const FUTURE_MS = 3_600_000;
const HELD_MS = 60_000;
const WIKIDATA = 1; // its place in SOURCES
const WATERMARKS = [{}, { perSource: true }, { perSource: true, idleMs: 10_000 }];
const MAX_AHEAD_MS = 10_000;
const DELAYS_MS = Array.from({ length: 61 }, (_, i) => i * 1000);

const $ = (id) => document.getElementById(id);
const settings = fromAddress(location.search);
let events = [];
let sample;
let live;

function table(body, rows) {
  body.replaceChildren(
    ...rows.map((cells) => {
      const row = document.createElement("tr");
      for (const cell of cells) row.insertCell().textContent = cell;
      return row;
    }),
  );
}

function draw() {
  const sizeMs = settings.window * 1000;
  const delayMs = settings.wait * 1000;
  const allowedMs = settings.correct * 1000;
  $("wait-value").textContent = `${settings.wait} s`;
  $("window-value").textContent = `${settings.window} s`;
  $("correct-value").textContent = `${settings.correct} s`;

  let arrived = events;
  if (settings.source === "sample" && events.length) {
    if (settings.held) arrived = holdBack(arrived, WIKIDATA, HELD_MS);
    if (settings.future) arrived = addFutureEvent(arrived, FUTURE_MS);
  }
  const { kept, setAside } = settings.guard ? setAsideFuture(arrived, MAX_AHEAD_MS) : { kept: arrived, setAside: [] };
  const aside = setAside.length ? `, ${setAside.length} set aside` : "";

  const options = { sizeMs, allowedMs, ...WATERMARKS[settings.sources] };
  const result = replay(kept, { ...options, delayMs });
  const waits = sweep(kept, { ...options, delaysMs: DELAYS_MS });
  const lost = result.lost.length;
  const count = result.closed.length + lost;
  const windows = [...result.closed, ...result.lost].sort((a, b) => a.startMs - b.startMs);
  $("dropped").textContent = percent(result.droppedShare, 2);
  $("dropped-note").textContent = `${result.droppedEvents.toLocaleString("en")} of ${kept.length.toLocaleString("en")}${aside}`;
  $("wrong").textContent = count ? `${result.wrongWindows + lost} of ${count}` : "-";
  $("wrong-note").textContent = lost ? `${lost} of them gave no result at all` : count ? `${result.stillOpen} still open at the end` : "no window has closed yet";
  $("waited").textContent = seconds(result.medianWaitMs);
  $("waited-note").textContent = count ? `after the window ends, ${seconds(result.longestWaitMs)} at most` : "after the window ends";
  $("corrections").textContent = settings.correct ? result.corrections.toLocaleString("en") : "Off";
  $("corrections-note").textContent = settings.correct ? `to ${result.correctedWindows} of ${count} windows` : "late events are dropped";

  drawTradeoff($("tradeoff"), waits, delayMs);
  drawArrivals($("arrivals-axes"), $("arrivals"), {
    events: kept,
    behind: lateness(kept),
    isLate: result.isLate,
    isCorrection: result.isCorrection,
    delayMs,
  });
  drawMissing($("missing"), windows);
  table($("windows"), windows.map((w) => [clock(w.startMs), w.count, w.corrected, w.dropped, percent(missingShare(w), 2), seconds(w.waitMs)]));
  table($("waits"), waits.map((r) => [
    seconds(r.delayMs, 0),
    percent(r.droppedShare, 2),
    r.closedWindows + r.lostWindows ? `${r.wrongWindows + r.lostWindows} of ${r.closedWindows + r.lostWindows}` : "-",
    seconds(r.medianWaitMs),
  ]));
}

let waiting = false;
function drawSoon() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => {
    waiting = false;
    draw();
  });
}

function startLive() {
  const recent = new RecentEvents(KEEP_MS);
  let lost = false;
  const close = connectLive({
    onEvent: (event) => recent.add(event),
    onStatus: (status) => (lost = status === "lost"),
  });
  const update = () => {
    events = recent.list();
    $("status").textContent = lost
      ? "The connection to Wikimedia was lost. Trying again."
      : events.length
        ? "Live from Wikimedia. The page keeps the last 5 minutes, so the numbers settle as it fills."
        : "Connecting to Wikimedia.";
    draw();
  };
  update();
  const timer = setInterval(update, 1000);
  return () => {
    clearInterval(timer);
    close();
  };
}

async function showSample() {
  try {
    sample ??= fetch("data/sample.csv").then((r) => {
      if (!r.ok) throw new Error(`the server answered ${r.status}`);
      return r.text();
    }).then(fromCsv);
    const loaded = await sample;
    if (settings.source !== "sample") return; // switched to live while loading
    events = loaded;
    $("status").textContent = `Recorded on ${new Date(events[0].publishedMs).toISOString().slice(0, 10)}, starting at ${clock(events[0].publishedMs)} UTC.`;
    draw();
  } catch (error) {
    sample = undefined;
    $("status").textContent = `The sample could not be loaded: ${error.message}. Reload the page, or switch to live.`;
  }
}

function useSource() {
  live?.();
  live = undefined;
  for (const name of ["future", "held"]) $(name).disabled = settings.source === "live";
  if (settings.source === "live") live = startLive();
  else showSample();
}

for (const name of ["wait", "window", "correct"]) {
  $(name).value = settings[name];
  $(name).addEventListener("input", (e) => {
    settings[name] = Number(e.target.value);
    drawSoon();
  });
}
$("sources").value = settings.sources;
$("sources").addEventListener("change", (e) => {
  settings.sources = Number(e.target.value);
  drawSoon();
});
for (const name of ["future", "guard", "held"]) {
  $(name).checked = settings[name] === 1;
  $(name).addEventListener("change", (e) => {
    settings[name] = e.target.checked ? 1 : 0;
    drawSoon();
  });
}
$("controls").elements.source.value = settings.source;
$("controls").addEventListener("submit", (e) => e.preventDefault());
$("controls").addEventListener("change", (e) => {
  if (e.target.name === "source") {
    settings.source = e.target.value;
    useSource();
  }
  history.replaceState(null, "", toAddress(settings));
});
let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth !== width) drawSoon(); // phones also resize when the address bar hides
  width = innerWidth;
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawSoon);
useSource();
