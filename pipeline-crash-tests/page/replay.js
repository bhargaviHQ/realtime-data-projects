// Turn the steps recorded in a crash test into the states the page shows, one per step.
//
// Each state says what is saved and where: the position in Kafka or Postgres, how often each payment
// is in the table, and what the worker only has in its memory.

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const named = ({ first, last }) => `payments ${first} to ${last}`;

export function states({ before, after, crash_after: crashAfter }, { count, upsert }) {
  const first = { kind: "start", text: "The worker starts at payment 0.", position: 0, table: Array(count).fill(0), inHand: [], unsaved: [] };
  const all = [first];
  const add = (change) => all.push({ ...all.at(-1), ...change });

  const commit = (step) =>
    all.at(-1).table.map((n, payment) => (payment < step.first || payment > step.last ? n : upsert ? 1 : n + 1));
  const again = (step) => all.at(-1).table.slice(step.first, step.last + 1).some((n) => n > 0);

  const take = (step) => {
    const base = { kind: "step", batch: step.batch, step: step.step };
    const next = step.last + 1;
    switch (step.step) {
      case "read the batch":
        return add({ ...base, text: `The worker reads ${named(step)}.`, inHand: range(step.first, step.last), unsaved: [] });
      case "save the position":
        return add({ ...base, text: `The worker saves its position: next is payment ${next}.`, position: next });
      case "timer saves the position":
        return add({ ...base, text: `Kafka's timer saves the position: next is payment ${next}.`, position: next });
      case "write half of the rows": {
        const half = range(step.first, step.first + (step.last - step.first + 1) / 2 - 1);
        return add({ ...base, text: "The worker writes half of the rows. They are not committed yet.", unsaved: half });
      }
      case "commit the rows": {
        const note = !again(step) ? "" : upsert ? " They were there already, and are replaced." : " They were there already, and are added again.";
        return add({ ...base, text: `The worker commits the rows of ${named(step)}.${note}`, table: commit(step), inHand: [], unsaved: [] });
      }
      case "commit the rows and the position":
        return add({ ...base, text: `The worker commits ${named(step)} and its position, next is ${next}, together.`, table: commit(step), position: next, inHand: [], unsaved: [] });
      default:
        throw new Error(`unknown step: ${step.step}`);
    }
  };

  before.forEach(take);
  if (crashAfter) {
    const lostWork = all.at(-1).inHand.length ? " What it had in memory is gone." : "";
    add({ kind: "crash", text: `The worker is killed.${lostWork}`, inHand: [], unsaved: [] });
    const { position } = all.at(-1);
    add({ kind: "restart", text: `A new worker starts at the saved position: payment ${position}.` });
    after.forEach(take);
  }
  return all;
}

export const lost = (table) => table.flatMap((n, payment) => (n === 0 ? [payment] : []));
export const repeated = (table) => table.flatMap((n, payment) => (n > 1 ? [payment] : []));
