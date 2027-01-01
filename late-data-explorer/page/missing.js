// One column per closed window: the share of its events that came too late to be counted.

import { HEIGHT, MARGIN, clock, el, frame, percent, seconds, timeAxis } from "./draw.js";
import { linear, ticks } from "./scale.js";
import { stepThrough } from "./tooltip.js";

export const missingShare = (w) => w.dropped / (w.count + w.corrected + w.dropped);

export function drawMissing(svg, windows) {
  const yTicks = ticks(100 * windows.reduce((max, w) => Math.max(max, missingShare(w)), 0));
  const y = linear([0, yTicks.at(-1)], [HEIGHT - MARGIN.bottom, MARGIN.top]);
  const width = frame(svg, {
    y,
    yTicks,
    yLabel: (v) => `${v}%`,
    yTitle: "Share of the window's events that is missing",
    xTitle: "Window (UTC)",
  });
  const span = windows.length ? [windows[0].startMs, windows.at(-1).endMs] : [0, 1];
  const x = linear(span, [MARGIN.left, width - MARGIN.right]);
  if (windows.length) timeAxis(svg, x, span, width);

  const base = y(0);
  const columns = windows.map((w) => {
    const slot = x(w.endMs) - x(w.startMs);
    const thick = Math.max(1, Math.min(24, slot - 2));
    const left = x(w.startMs) + (slot - thick) / 2;
    const top = y(100 * missingShare(w));
    const r = Math.min(4, thick / 2, base - top);
    const path = `M${left},${base}V${top + r}q0,${-r} ${r},${-r}h${thick - 2 * r}q${r},0 ${r},${r}V${base}Z`;
    const column = el("path", { d: path, class: "column" });
    svg.append(column);
    return column;
  });

  const middle = (w) => (x(w.startMs) + x(w.endMs)) / 2;
  const clear = () => columns.forEach((c) => c.classList.remove("active"));
  stepThrough(svg, {
    count: windows.length,
    nearest: (px) => {
      const after = windows.findIndex((w) => x(w.endMs) >= px);
      return after < 0 ? windows.length - 1 : after;
    },
    clear,
    show: (i) => {
      clear();
      columns[i].classList.add("active");
      const w = windows[i];
      return [middle(w), `${clock(w.startMs)} to ${clock(w.endMs)}`, [
        [percent(missingShare(w)), "missing", "dropped"],
        [String(w.dropped), "dropped"],
        [String(w.count), "in the first result"],
        [String(w.corrected), "added by corrections"],
        [seconds(w.waitMs), "until the first result"],
      ]];
    },
  });
}
