// Open the crash page in a real browser and compare every replay with the measured results.
// See late-data-explorer/scripts/check-page.js for how to run it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { serveSite } from "../../scripts/serve_site.js";

const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const results = JSON.parse(readFileSync(new URL("../results/crashes.json", import.meta.url), "utf8"));
const { base, close } = await serveSite();
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
try {
  for (const [name, width, colorScheme] of [["wide", 1000, "light"], ["phone", 375, "dark"]]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme, reducedMotion: "reduce" });
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    await page.goto(base);
    await page.click("a[href='pipeline-crash-tests/']");
    await page.waitForSelector(".steps button");
    assert.equal(await page.locator(".steps button").count(), results.length);
    if (shots) await page.screenshot({ path: join(shots, `crash-${name}.png`), fullPage: true });

    const shown = (selector) => page.$$eval(selector, (cells) => cells.map((c) => Number(c.textContent)));
    for (const result of results) {
      await page.click(`[data-key="${result.design}/${result.crash_after ?? "none"}"]`);
      assert.equal(await page.textContent("#play"), "Pause", "choosing a crash plays it");
      await page.locator("#at").fill(await page.getAttribute("#at", "max"));
      assert.equal(await page.textContent("#play"), "Play", "moving the slider stops it");
      assert.deepEqual(await shown("#table .gone"), result.lost);
      assert.deepEqual(await shown("#table .twice"), result.repeated);
    }

    await page.goto(`${base}/pipeline-crash-tests/#rows-first/commit%20the%20rows`);
    await page.reload();
    await page.waitForFunction(() => document.getElementById("verdict").textContent.includes("20 to 29 are in the table twice"));
    await page.click("#back");
    await page.click("#play");
    await page.waitForFunction(() => document.getElementById("play").textContent === "Play"); // stops at the end
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${name}: the page is ${overflow}px too wide`);
    assert.deepEqual(problems, []);
    await page.close();
    console.log(`${name}: ok`);
  }
} finally {
  await browser.close();
  close();
}
