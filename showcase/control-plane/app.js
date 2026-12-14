// State and actions shared by the views of the Control plane example: which breakouts are open, and every change the owner can make.
import { toast } from "../../src/js/index.js";
import { DECISIONS, MACHINES, NEEDS, NOW, clock, jobOf, machineOf, takesJobs } from "./data.js";

const builders = new Map();
const open = [];
let paint = () => {};

/** A view registers how a kind of breakout is built: register("machine", (id) => html). */
export const register = (kind, build) => builders.set(kind, build);
export const onRedraw = (fn) => { paint = fn; };
/** Draw the open page again after a change a view made to the data. */
export const redraw = (options = {}) => paint(options);
export const isOpen = (key) => open.some((o) => o.key === key);

export function buildBreakout(key) {
  const at = key.indexOf(":");
  const build = builders.get(at < 0 ? key : key.slice(0, at));
  return build ? build(at < 0 ? "" : key.slice(at + 1)) : "";
}

export function buildBreakouts(zone) {
  return open.filter((o) => o.zone === zone).map(({ key }) => buildBreakout(key)).join("");
}

export function toggleBreakout(key, zone) {
  if (isOpen(key)) return closeBreakout(key);
  open.unshift({ key, zone });
  paint({ focus: key, zone });
}
export function closeBreakout(key) {
  const at = open.findIndex((o) => o.key === key);
  if (at >= 0) open.splice(at, 1);
  paint({ closed: key });
}
/** Close the breakout opened last and say which it was. */
export function closeNewest() {
  const last = open[0];
  if (last) closeBreakout(last.key);
  return last?.key ?? null;
}
export function closeAll() {
  open.length = 0;
}

const log = (entry) => DECISIONS.unshift({ at: clock(NOW), ...entry });
const UNDO_MS = 9000;

/**
 * Every change the owner or the AI makes goes through here: one line in the decision log, one toast, one redraw.
 * entry is { who = "owner", subject, from, to, why }. `say` is the toast. `undo` puts the data back; when it is
 * given the toast carries an Undo button, and pressing it logs the reversal as its own line.
 */
export function decide(entry, { say, tone, undo } = {}) {
  const line = { who: "owner", ...entry };
  log(line);
  const action = undo && {
    label: "Undo",
    onClick: () => {
      undo();
      log({ who: "owner", subject: line.subject, from: line.to, to: line.from, why: "Undone by the owner" });
      toast(`Undone: ${line.subject} is back to ${line.from}`);
      paint({});
    },
  };
  if (say) toast(say, { tone, ...(action ? { action, timeout: UNDO_MS } : {}) });
  paint({});
}

export function setMode(id, mode) {
  const m = machineOf(id);
  if (!m || m.mode === mode) return;
  const before = { mode: m.mode, modeBy: m.modeBy, modeWhy: m.modeWhy, modeSince: m.modeSince, max: m.max };
  Object.assign(m, { mode, modeBy: "owner", modeWhy: "Pinned by the owner", modeSince: clock(NOW), max: null });
  decide({ subject: id, from: before.mode, to: `${mode}, pinned`, why: "Pinned on the control plane" }, { say: `${id} is pinned to ${mode}`, undo: () => Object.assign(m, before) });
}

export function startMax(jobId, minutes, ids) {
  const job = jobOf(jobId);
  if (job?.state !== "queued") return toast("That job is no longer waiting");
  if (ids.some((id) => !machineOf(id))) return toast("A selected machine is no longer enrolled");
  const name = `${job.repo} · ${job.name}`;
  for (const id of ids) {
    const m = machineOf(id);
    m.max = { job: name, minutes, back: m.mode };
    log({ who: "owner", subject: id, from: m.mode, to: `max for ${minutes} min`, why: `${name}, then back to ${m.mode}` });
  }
  Object.assign(job, { state: "running", value: 5, reason: `max window on ${ids.join(" and ")}`, waits: null, at: [job.at[0], job.at[1], NOW, NOW + minutes / 60] });
  toast(`max started for ${name}`, { tone: "success" });
  paint({});
}

export function answerNeed(id, answer) {
  const at = NEEDS.findIndex((n) => n.id === id);
  if (at < 0) return;
  const [n] = NEEDS.splice(at, 1);
  decide({ subject: n.from === "AI" ? "AI proposal" : n.from, from: "waiting", to: answer.toLowerCase(), why: n.text }, { say: `${answer}: logged as the owner`, undo: () => NEEDS.splice(at, 0, n) });
}

export const fitsMax = (job) => MACHINES.filter((m) => takesJobs(m) && (job?.needs.OS === "macOS" ? m.id === "wren" : m.id !== "wren"));
