// Open the built site in a real browser and check it against the engine.
//   npm install --no-save playwright && node scripts/check-page.js [--shots folder]
// BROWSER_CHANNEL=chrome uses the installed Chrome instead of Playwright's own browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { addFutureEvent } from "../src/future.js";
import { fromCsv } from "../src/recording.js";
import { holdBack } from "../src/sources.js";
import { replay } from "../src/replay.js";

const site = fileURLToPath(new URL("../../_site", import.meta.url));
const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".csv": "text/csv" };
const server = createServer((request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname));
  if (path.endsWith("/")) path += "index.html";
  try {
    const body = readFileSync(join(site, path));
    response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((ready) => server.once("listening", ready));
const base = `http://127.0.0.1:${server.address().port}`;

const events = fromCsv(readFileSync(new URL("../data/sample.csv", import.meta.url), "utf8"));
const expected = (window, wait, correct = 0) => {
  const r = replay(events, { sizeMs: window * 1000, delayMs: wait * 1000, allowedMs: correct * 1000 });
  return [`${(100 * r.droppedShare).toFixed(2)}%`, `${r.wrongWindows} of ${r.closed.length}`];
};

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
try {
  const shown = (page) => Promise.all(["#dropped", "#wrong"].map((id) => page.textContent(id)));
  const loaded = (page) => page.waitForFunction(() => document.getElementById("dropped").textContent.endsWith("%"));

  for (const [name, width, colorScheme] of [["wide", 1000, "light"], ["phone", 375, "dark"]]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme });
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));

    await page.goto(base);
    await page.click("a[href='late-data-explorer/']");
    await loaded(page);
    assert.deepEqual(await shown(page), expected(10, 5));

    await page.locator("#wait").fill("20");
    await page.locator("#window").fill("30");
    await page.waitForFunction(() => document.getElementById("window-value").textContent === "30 s");
    await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, expected(30, 20)[0]);
    assert.deepEqual(await shown(page), expected(30, 20));
    assert.match(page.url(), /window=30&wait=20/);
    await page.reload();
    await loaded(page);
    assert.deepEqual(await shown(page), expected(30, 20), "the link opens the same view");

    await page.focus("#tradeoff");
    await page.keyboard.press("ArrowRight");
    assert.ok((await page.textContent(".tooltip")).includes(expected(30, 0)[0]));
    await page.evaluate(() => {
      for (const [id, value] of [["wait", 5], ["window", 10]]) {
        const slider = document.getElementById(id);
        slider.value = value;
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, expected(10, 5)[0]);
    assert.ok((await page.textContent(".tooltip")).includes(expected(10, 0)[0]), "an open tooltip follows the sliders");
    await page.keyboard.press("Escape");
    await page.locator("#correct").fill("10");
    await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, expected(10, 5, 10)[0]);
    assert.deepEqual(await shown(page), expected(10, 5, 10));
    assert.equal(await page.textContent("#corrections"), String(replay(events, { sizeMs: 10_000, delayMs: 5000, allowedMs: 10_000 }).corrections));

    await page.locator("#correct").fill("0");
    await page.check("#future");
    const bad = replay(addFutureEvent(events, 3_600_000), { sizeMs: 10_000, delayMs: 5000 });
    await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, `${(100 * bad.droppedShare).toFixed(2)}%`);
    assert.equal(await page.textContent("#wrong"), `${bad.wrongWindows + bad.lost.length} of ${bad.closed.length + bad.lost.length}`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-future.png`), fullPage: true });
    await page.check("#guard");
    await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, expected(10, 5)[0]);
    assert.deepEqual(await shown(page), expected(10, 5), "the guard gives the normal results back");
    assert.match(page.url(), /future=1&guard=1/);

    await page.check("#held");
    await page.selectOption("#sources", "2");
    const quiet = replay(holdBack(events, 1, 60_000), { sizeMs: 10_000, delayMs: 5000, perSource: true, idleMs: 10_000 });
    await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, `${(100 * quiet.droppedShare).toFixed(2)}%`);
    await page.selectOption("#sources", "1");
    const slow = replay(holdBack(events, 1, 60_000), { sizeMs: 10_000, delayMs: 5000, perSource: true });
    await page.waitForFunction((text) => document.getElementById("waited-note").textContent.includes(text), `${(slow.longestWaitMs / 1000).toFixed(1)} s`);

    if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${name}: the page is ${overflow}px too wide`);
    assert.deepEqual(problems, []);
    await page.close();
    console.log(`${name}: ok`);
  }

  // Live mode against a made-up stream, so the check does not depend on Wikimedia.
  const page = await browser.newPage();
  const message = (time, late = 0) =>
    `data: ${JSON.stringify({ meta: { domain: "x", dt: new Date(time * 1000).toISOString() }, timestamp: time - late, type: "edit", wiki: "x" })}\n\n`;
  await page.route("https://stream.wikimedia.org/**", (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      headers: { "access-control-allow-origin": "*" },
      body: "retry: 600000\n\n" + message(1000) + "data: broken\n\n" + message(1020) + message(1021, 20),
    }));
  await page.goto(`${base}/late-data-explorer/?source=live&window=10&wait=0`);
  await loaded(page);
  assert.deepEqual(await shown(page), ["33.33%", "1 of 1"]);
  await page.check("input[value=sample]");
  await page.waitForFunction((text) => document.getElementById("dropped").textContent === text, expected(10, 0)[0]);
  console.log("live: ok");
} finally {
  await browser.close();
  server.close();
}
