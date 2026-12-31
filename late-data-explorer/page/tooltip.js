// One tooltip for the whole page. Text is always set as text, never as HTML.

const box = document.createElement("div");
box.className = "tooltip";
box.hidden = true;
document.body.append(box);

/** rows: [value, label, colour name or undefined]. x and y are positions in the window. */
export function showTooltip(x, y, title, rows) {
  const heading = document.createElement("div");
  heading.textContent = title;
  box.replaceChildren(
    heading,
    ...rows.map(([value, label, colour]) => {
      const row = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = value;
      if (colour) {
        const key = document.createElement("i");
        key.style.background = `var(--${colour})`;
        row.append(key);
      }
      row.append(strong, ` ${label}`);
      return row;
    }),
  );
  box.hidden = false;
  const { width, height } = box.getBoundingClientRect();
  const left = x + 14 + width > innerWidth ? x - width - 14 : x + 14;
  box.style.left = `${Math.max(4, left)}px`;
  box.style.top = `${Math.max(4, Math.min(y - height / 2, innerHeight - height - 4))}px`;
}

export const hideTooltip = () => {
  box.hidden = true;
};

const openAt = new WeakMap(); // svg -> { index, clientY }

/**
 * Let a pointer or the arrow keys step through the positions of a chart.
 * nearest(px) gives an index; show(index) highlights it and returns [px, title, rows].
 * Charts call this on every redraw, so a tooltip that is open is filled again with the new values.
 */
export function stepThrough(svg, { count, nearest, show, clear }) {
  let index = openAt.get(svg)?.index ?? -1;
  const go = (next, clientY) => {
    if (!count) return leave();
    index = Math.max(0, Math.min(count - 1, next));
    openAt.set(svg, { index, clientY });
    const [px, title, rows] = show(index);
    const area = svg.getBoundingClientRect();
    showTooltip(area.left + px, clientY ?? area.top + area.height / 2, title, rows);
  };
  const leave = () => {
    index = -1;
    openAt.delete(svg);
    clear();
    hideTooltip();
  };
  svg.onpointermove = (e) => go(nearest(e.clientX - svg.getBoundingClientRect().left), e.clientY);
  svg.onpointerdown = svg.onpointermove;
  svg.onpointerleave = leave;
  svg.onblur = leave;
  svg.onkeydown = (e) => {
    if (e.key === "Escape") return leave();
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    go(index < 0 && step < 0 ? count - 1 : index + step);
  };
  if (openAt.has(svg)) go(index, openAt.get(svg).clientY);
}
