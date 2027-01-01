// Every event as a dot: when it was published, and how far behind the newest event it was.
// Drawn on a canvas because there are thousands; the axes are an svg underneath.

import { HEIGHT, MARGIN, clock, el, frame, seconds, timeAxis } from "./draw.js";
import { linear, ticks } from "./scale.js";
import { hideTooltip, showTooltip } from "./tooltip.js";

let pointer = null; // the last position over the chart, to refill the tooltip after a redraw
const REACH = 24; // how close the pointer has to be to a dot, in pixels

export function drawArrivals(svg, canvas, { events, behind, isLate, isCorrection, delayMs }) {
  const largest = behind.reduce((a, b) => Math.max(a, b), 0);
  const yTicks = ticks(Math.max(largest, delayMs) / 1000);
  const y = linear([0, yTicks.at(-1) * 1000], [HEIGHT - MARGIN.bottom, MARGIN.top]);
  const width = frame(svg, {
    y: (s) => y(s * 1000),
    yTicks,
    yLabel: (s) => s.toLocaleString("en"),
    yTitle: "Seconds behind the newest event",
    xTitle: "Time published (UTC)",
  });
  const span = events.length ? [events[0].publishedMs, events.at(-1).publishedMs] : [0, 1];
  const x = linear(span, [MARGIN.left + 4, width - MARGIN.right - 4]);
  if (events.length) timeAxis(svg, x, span, width);

  const line = y(delayMs);
  svg.append(el("line", { x1: MARGIN.left, x2: width - MARGIN.right, y1: line, y2: line, class: "reference" }));

  const ratio = devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = HEIGHT * ratio;
  canvas.style.height = `${HEIGHT}px`;
  const style = getComputedStyle(document.documentElement);
  const colour = (name) => style.getPropertyValue(`--${name}`).trim();
  const g = canvas.getContext("2d");
  g.scale(ratio, ratio);
  const dot = (i, radius) => {
    g.beginPath();
    g.arc(x(events[i].publishedMs), y(behind[i]), radius, 0, 2 * Math.PI);
    g.fill();
  };
  g.fillStyle = colour("kept");
  g.globalAlpha = 0.35;
  events.forEach((_, i) => isLate[i] || isCorrection[i] || dot(i, 2));
  g.globalAlpha = 1;
  events.forEach((_, i) => {
    if (!isCorrection[i]) return;
    g.fillStyle = colour("kept");
    dot(i, 4);
    g.fillStyle = colour("surface");
    dot(i, 2);
  });
  // All the rings first: a ring drawn later would erase the dots next to it.
  for (const [name, radius] of [["surface", 4.5], ["dropped", 3.5]]) {
    g.fillStyle = colour(name);
    events.forEach((_, i) => isLate[i] && dot(i, radius));
  }

  // The label goes on the canvas, last, so that no dot covers it.
  const label = `Wait: ${delayMs / 1000} s`;
  g.font = `600 12px ${getComputedStyle(document.body).fontFamily}`;
  g.textAlign = "right";
  g.lineWidth = 5;
  g.lineJoin = "round";
  g.strokeStyle = colour("surface");
  g.strokeText(label, width - MARGIN.right, line - 7);
  g.fillStyle = colour("ink");
  g.fillText(label, width - MARGIN.right, line - 7);

  const point = (e) => {
    pointer = { clientX: e.clientX, clientY: e.clientY };
    const area = canvas.getBoundingClientRect();
    const px = e.clientX - area.left;
    const py = e.clientY - area.top;
    let best = -1;
    let distance = REACH ** 2;
    for (let i = 0; i < events.length; i++) {
      const d = (x(events[i].publishedMs) - px) ** 2 + (y(behind[i]) - py) ** 2;
      if (d < distance) [best, distance] = [i, d];
    }
    if (best < 0) return hideTooltip();
    const event = events[best];
    showTooltip(e.clientX, e.clientY, `${event.type} on ${event.wiki}`, [
      [seconds(behind[best], 0), "behind the newest event"],
      [clock(event.eventMs), "happened"],
      [clock(event.publishedMs), "published"],
      ...(event.added ? [["Wrong clock", "added to the sample"]] : []),
      [isLate[best] ? "Dropped" : isCorrection[best] ? "Counted as a correction" : "Counted", "", isLate[best] ? "dropped" : "kept"],
    ]);
  };
  canvas.onpointermove = point;
  canvas.onpointerdown = point;
  canvas.onpointerleave = () => {
    pointer = null;
    hideTooltip();
  };
  if (pointer) point(pointer);
}
