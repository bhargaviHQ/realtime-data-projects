// Small helpers shared by the charts.

const SVG = "http://www.w3.org/2000/svg";
export const HEIGHT = 240;
export const MARGIN = { top: 22, right: 14, bottom: 40, left: 46 };

export function el(name, attributes = {}, text) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

export const clock = (ms) => new Date(ms).toISOString().slice(11, 19);
export const percent = (share, digits = 1) => (Number.isFinite(share) ? `${(100 * share).toFixed(digits)}%` : "-");
export const seconds = (ms, digits = 1) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(digits)} s` : "-");

/** Empty the svg, set its size, and draw the frame: grid, y values, baseline and axis titles. */
export function frame(svg, { y, yTicks, yLabel, xTitle, yTitle }) {
  const width = svg.parentElement.clientWidth;
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${HEIGHT}`);
  svg.setAttribute("height", HEIGHT);
  for (const value of yTicks) {
    const at = y(value);
    svg.append(
      el("line", { x1: MARGIN.left, x2: width - MARGIN.right, y1: at, y2: at, class: value === 0 ? "axis" : "grid" }),
      el("text", { x: MARGIN.left - 8, y: at + 4, "text-anchor": "end" }, yLabel(value)),
    );
  }
  svg.append(
    el("text", { x: 0, y: 12 }, yTitle),
    el("text", { x: width - MARGIN.right, y: HEIGHT - 4, "text-anchor": "end" }, xTitle),
  );
  return width;
}

/** Four or fewer clock times along the bottom. */
export function timeAxis(svg, x, [from, to], width) {
  const parts = width < 480 ? 2 : 4;
  for (let i = 0; i <= parts; i++) {
    const ms = from + ((to - from) * i) / parts;
    const anchor = i === 0 ? "start" : i === parts ? "end" : "middle";
    svg.append(el("text", { x: x(ms), y: HEIGHT - 22, "text-anchor": anchor }, clock(ms)));
  }
}
