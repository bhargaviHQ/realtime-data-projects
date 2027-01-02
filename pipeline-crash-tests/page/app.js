import { lost, repeated, states } from "./replay.js";

const PACE_MS = 700;
const $ = (id) => document.getElementById(id);
const load = (name) => fetch(`results/${name}.json`).then((r) => {
  if (!r.ok) throw new Error(`the server answered ${r.status}`);
  return r.json();
});

const make = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const isWrong = (r) => r.lost.length + r.repeated.length > 0;
const outcome = (r) =>
  r.lost.length ? `Loses ${r.lost.length}` : r.repeated.length ? `Repeats ${r.repeated.length}` : "Correct";
const key = (r) => `${r.design}/${r.crash_after ?? "none"}`;

let about;
let results;
let replay = [];
let index = 0;
let timer;

function drawDesigns() {
  for (const [name, design] of Object.entries(about.designs)) {
    const mine = results.filter((r) => r.design === name);
    const crashes = mine.filter((r) => r.crash_after);
    const wrong = crashes.filter(isWrong).length;
    const block = make("div", undefined, "design");
    const title = make("h3", design.title);
    title.append(make("span", wrong ? `wrong after ${wrong} of ${crashes.length} crashes` : `correct after all ${crashes.length} crashes`, wrong ? "bad" : "good"));
    const steps = make("div", undefined, "steps");
    for (const result of [...crashes, mine.find((r) => !r.crash_after)]) {
      const button = make("button", result.crash_after ?? "no crash");
      button.type = "button";
      button.dataset.key = key(result);
      button.prepend(make("b", outcome(result), isWrong(result) ? "bad" : "good"));
      button.addEventListener("click", () => {
        choose(result);
        // start just before the batch with the crash; the slider goes back to the beginning
        go(Math.max(0, replay.findIndex((s) => s.batch === 2) - 1));
        play();
        $("replay").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      });
      steps.append(button);
    }
    block.append(title, steps);
    $("designs").append(block);
  }
}

function choose(result) {
  stop();
  const design = about.designs[result.design];
  replay = states(result, { count: about.count, upsert: design.upsert });
  $("at").max = replay.length - 1;
  $("chosen").textContent = `${design.title}. ${result.crash_after ? `Killed after: ${result.crash_after}.` : "Not killed."}`;
  for (const button of document.querySelectorAll(".steps button")) {
    button.setAttribute("aria-pressed", button.dataset.key === key(result));
  }
  history.replaceState(null, "", `#${encodeURI(key(result))}`);
}

function grid(box, classOf) {
  box.replaceChildren(...Array.from({ length: about.count }, (_, payment) => make("span", payment, classOf(payment))));
}

const list = (payments) => `${payments[0]} to ${payments.at(-1)}`; // always one batch

function go(to) {
  index = Math.max(0, Math.min(replay.length - 1, to));
  const state = replay[index];
  const atEnd = index === replay.length - 1;
  $("at").value = index;
  $("at").setAttribute("aria-valuetext", state.text);
  $("text").textContent = state.text;
  $("back").disabled = index === 0;
  $("next").disabled = atEnd;

  grid($("kafka"), (p) => (state.inHand.includes(p) ? "hand" : p < state.position ? "done" : ""));
  $("kafka").setAttribute("aria-label", `Saved position: payment ${state.position}. ${state.inHand.length} payments in memory.`);
  // A payment before the saved position that is neither stored nor in memory will never be read again.
  const gone = (p) => state.table[p] === 0 && p < state.position && !state.inHand.includes(p);
  grid($("table"), (p) =>
    state.table[p] > 1 ? "twice" : state.table[p] === 1 ? "once" : gone(p) ? "gone" : state.unsaved.includes(p) ? "unsaved" : "");
  const missing = lost(state.table).filter(gone);
  const twice = repeated(state.table);
  $("table").setAttribute("aria-label", `${state.table.filter(Boolean).length} payments stored, ${twice.length} of them twice, ${missing.length} lost.`);

  const verdict = missing.length ? `Payments ${list(missing)} are lost: the new worker starts after them.`
    : twice.length ? `Payments ${list(twice)} are in the table twice.`
    : atEnd ? "All 50 payments are there, once each." : "";
  $("verdict").textContent = verdict;
  $("verdict").className = missing.length || twice.length ? "bad" : "good";
}

function stop() {
  clearInterval(timer);
  timer = undefined;
  $("play").textContent = "Play";
}

function play() {
  if (index === replay.length - 1) go(0);
  $("play").textContent = "Pause";
  timer = setInterval(() => {
    go(index + 1);
    if (index === replay.length - 1) stop();
  }, PACE_MS);
}

$("play").addEventListener("click", () => (timer ? stop() : play()));
$("back").addEventListener("click", () => { stop(); go(index - 1); });
$("next").addEventListener("click", () => { stop(); go(index + 1); });
$("at").addEventListener("input", (e) => { stop(); go(Number(e.target.value)); });

try {
  [about, results] = await Promise.all([load("designs"), load("crashes")]);
  drawDesigns();
  const wanted = decodeURI(location.hash.slice(1));
  choose(results.find((r) => key(r) === wanted) ?? results.find((r) => key(r) === "position-first/save the position"));
  go(replay.length - 1); // show how it ended; nothing moves until someone asks for it
} catch (error) {
  $("chosen").textContent = `The results could not be loaded: ${error.message}. Reload the page to try again.`;
}
