// Two lines over the wait: the share of events dropped, and the share of windows left wrong.

import { HEIGHT, MARGIN, el, frame, percent, seconds } from "./draw.js";
import { linear } from "./scale.js";
import { stepThrough } from "./tooltip.js";

const SERIES = [
  { key: "wrongShare", colour: "wrong", label: "of windows wrong" },
  { key: "droppedShare", colour: "dropped", label: "of events dropped" },
];

export function drawTradeoff(svg, rows, delayMs) {
  const y = linear([0, 1], [HEIGHT - MARGIN.bottom, MARGIN.top]);
  const width = frame(svg, {
    y,
    yTicks: [0, 0.25, 0.5, 0.75, 1],
    yLabel: (v) => percent(v, 0),
    yTitle: "Share of events or windows",
    xTitle: "Wait for late events (seconds)",
  });
  const last = rows.at(-1).delayMs;
  const x = linear([0, last], [MARGIN.left, width - MARGIN.right]);
  for (let ms = 0; ms <= last; ms += 10_000) {
    svg.append(el("text", { x: x(ms), y: HEIGHT - 22, "text-anchor": ms === last ? "end" : "middle" }, ms / 1000));
  }

  const now = x(delayMs);
  const nearRight = now > width - 90;
  svg.append(
    el("line", { x1: now, x2: now, y1: MARGIN.top, y2: HEIGHT - MARGIN.bottom, class: "reference" }),
    el("text", { x: now + (nearRight ? -6 : 6), y: MARGIN.top + 10, "text-anchor": nearRight ? "end" : "start", class: "halo" },
      `Wait: ${delayMs / 1000} s`),
  );
  for (const { key, colour } of SERIES) {
    const points = rows.filter((r) => Number.isFinite(r[key])).map((r) => `${x(r.delayMs)},${y(r[key])}`);
    svg.append(el("polyline", { points: points.join(" "), class: "line", style: `stroke: var(--${colour})` }));
  }

  const hair = el("line", { y1: MARGIN.top, y2: HEIGHT - MARGIN.bottom, class: "axis", visibility: "hidden" });
  const dots = SERIES.map(({ colour }) => el("circle", { r: 4, class: "dot", style: `fill: var(--${colour})`, visibility: "hidden" }));
  svg.append(hair, ...dots);
  const clear = () => [hair, ...dots].forEach((n) => n.setAttribute("visibility", "hidden"));
  stepThrough(svg, {
    count: rows.length,
    nearest: (px) => Math.round(((px - MARGIN.left) / (width - MARGIN.right - MARGIN.left)) * (rows.length - 1)),
    clear,
    show: (i) => {
      clear();
      const row = rows[i];
      const at = x(row.delayMs);
      hair.setAttribute("x1", at);
      hair.setAttribute("x2", at);
      hair.setAttribute("visibility", "visible");
      SERIES.forEach(({ key }, s) => {
        if (!Number.isFinite(row[key])) return;
        dots[s].setAttribute("cx", at);
        dots[s].setAttribute("cy", y(row[key]));
        dots[s].setAttribute("visibility", "visible");
      });
      return [at, `Wait ${row.delayMs / 1000} s`, [
        ...SERIES.map(({ key, label, colour }) => [percent(row[key], key === "droppedShare" ? 2 : 0), label, colour]),
        [seconds(row.medianWaitMs), "until the first result"],
      ]];
    },
  });
}
