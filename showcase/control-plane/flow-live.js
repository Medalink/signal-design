// What moved on the Flow board since it was last drawn. It compares the simulation's state between two draws and
// turns each difference into an event: a line for the feed, the node it happened at and the cables it travelled.
import { AGENTS, BUILD, CHANGES, FLAGS, LANDING, NOW, runOf } from "./data.js";

const SHIP_STEPS = 12;
const BATCHED_AT = 6;
const STALE_HOURS = 3 / 60;
const KEPT = 40;
export const LAB_MINUTES = 3.7;
export const EDGE_MINUTES = 9;
const RETURN_OF = { agent: "agents-flags", ship: "lander-flags", ring: "rings-flags", bot: "lab-flags", alert: "aerie-alerts", log: "aerie-logs", storage: "aerie-storage", issue: "you-flags", task: "you-flags", feedback: "you-flags" };

/** Counters that only ever rise while the board is open: agent turns baton recorded, and requests through the AI proxy. */
export const COUNTS = { turns: 14212, requests: 21460 };
/** Newest first: { id, at, text, node, links }. */
export const EVENTS = [];
const seen = { changes: new Map(), batches: new Map(), flags: new Map(), rings: "", at: null };
let seq = 0;

export const runKind = (run) => (["chat", "workflow", "fixer"].includes(run?.kind) ? run.kind : "flag run");
const stateOf = (change) => (change.status === "failed" ? "stopped" : change.step.startsWith("in batch") ? "batched" : "ship");
const gateOf = (batch) => batch.gates.find(([, state]) => state === "running" || state === "failed")?.[0] ?? "land";

/** Minutes since a batch last landed while the board was open, or null before the first one. */
export const sinceLanding = () => (LANDING.lastLanded == null ? null : (NOW - LANDING.lastLanded) * 60);
export const buildNow = () => (LANDING.lastLanded == null ? BUILD.sha : (Math.floor(LANDING.lastLanded * 1e6) % 0xfffffff).toString(16).padStart(7, "0"));
const ringPhase = () => {
  const t = sinceLanding();
  return t == null ? "" : t < LAB_MINUTES ? "installing" : t < EDGE_MINUTES ? "exercising" : "passed";
};

/** Which step of ship a change is at, 0 to 11, or -1 when it left ship. */
export function shipStep(change) {
  const first = seen.changes.get(change.id)?.first ?? change.left;
  if (stateOf(change) !== "ship") return -1;
  return Math.min(SHIP_STEPS - 1, Math.floor(((first - change.left) / Math.max(1, first - BATCHED_AT)) * SHIP_STEPS));
}

function remember() {
  seen.changes = new Map(CHANGES.map((c) => [c.id, { first: c.left, state: stateOf(c), agent: c.agent }]));
  seen.batches = new Map(LANDING.batches.map((b) => [b.id, `${b.state}:${gateOf(b)}`]));
  seen.flags = new Map(FLAGS.map((f) => [f.id, { state: f.state, text: f.text }]));
  seen.rings = ringPhase();
}

function seed() {
  const say = (at, text, node) => EVENTS.push({ id: `e${seq++}`, at, text, node, links: [] });
  for (const b of LANDING.batches) say(b.at[0], b.state === "failed" ? `Batch ${b.id} failed at ${gateOf(b)}. ${b.fixer.agent} is on it` : `Batch ${b.id} is at ${gateOf(b)}`, "lander");
  for (const f of FLAGS.filter((x) => x.urgency === "urgent")) say(f.claimedAt ?? f.at, f.state === "claimed" ? `A run started for: ${f.text}` : `New urgent flag: ${f.text}`, f.state === "claimed" ? "engine" : "flags");
  for (const c of CHANGES) say(c.since, `${c.agent} shipped to ${runOf(c.run).repo}`, "ship");
  EVENTS.sort((a, b) => b.at - a.at);
}

/** Record what changed since the last call and return the new events, oldest first. */
export function watch() {
  const idle = seen.at == null || NOW - seen.at > STALE_HOURS;
  if (NOW !== seen.at) {
    const beats = AGENTS.filter((a) => a.beat).length;
    COUNTS.turns += beats;
    COUNTS.requests += beats * 3;
  }
  seen.at = NOW;
  if (idle) {
    if (!EVENTS.length) seed();
    remember();
    return [];
  }
  const fresh = [];
  const say = (text, node, links = []) => fresh.push({ id: `e${seq++}`, at: NOW, text, node, links });

  for (const c of CHANGES) {
    const was = seen.changes.get(c.id);
    const state = stateOf(c);
    if (!was) {
      seen.changes.set(c.id, { first: c.left, state, agent: c.agent });
      say(`${c.agent} shipped to ${runOf(c.run).repo}`, "ship", [`run-${runKind(runOf(c.run)).replace(" run", "")}`]);
    } else if (was.state !== state) {
      was.state = state;
      if (state === "batched") say(`${c.agent} passed ship and waits for a batch`, "lander", ["ship-lander"]);
      else say(`${c.agent} was stopped in ship, back to its author`, "ship");
    }
  }
  for (const id of [...seen.changes.keys()]) if (!CHANGES.some((c) => c.id === id)) seen.changes.delete(id);

  for (const b of LANDING.batches) {
    const now = `${b.state}:${gateOf(b)}`;
    const was = seen.batches.get(b.id);
    seen.batches.set(b.id, now);
    if (!was) say(`Batch ${b.id} started: ${b.commits} changes of ${b.repos}`, "lander");
    else if (was !== now && b.state === "failed") say(`Batch ${b.id} failed at ${gateOf(b)}. ${b.fixer.agent} started`, "lander", ["lander-flags", "flags-urgent", "engine-agents"]);
    else if (was !== now) say(`Batch ${b.id} is at ${gateOf(b)}`, "lander");
  }
  for (const id of [...seen.batches.keys()]) {
    if (LANDING.batches.some((b) => b.id === id)) continue;
    seen.batches.delete(id);
    say(`Batch ${id} landed on main as ${buildNow()}`, "main", ["lander-main", "main-rings", "rings-lab", "rings-edge"]);
  }

  for (const f of FLAGS) {
    const was = seen.flags.get(f.id);
    seen.flags.set(f.id, { state: f.state, text: f.text });
    if (!was) say(`New ${f.urgency} flag: ${f.text}`, "flags", [RETURN_OF[f.source]]);
    else if (was.state !== f.state) say(`A run started for: ${f.text}`, "engine", [`flags-${f.urgency}`, "engine-agents"]);
  }
  for (const [id, was] of [...seen.flags]) {
    if (FLAGS.some((f) => f.id === id)) continue;
    seen.flags.delete(id);
    say(`Fixed and landed: ${was.text}`, "flags");
  }

  const phase = ringPhase();
  if (phase !== seen.rings) {
    seen.rings = phase;
    if (phase === "exercising") say(`lab installed ${buildNow()}. Bots and e2e started`, "lab", ["lab-aerie"]);
    if (phase === "passed") say(`edge passed on ${buildNow()}. relay can take a promote`, "edge", ["edge-aerie"]);
  }

  EVENTS.unshift(...[...fresh].reverse());
  EVENTS.length = Math.min(EVENTS.length, KEPT);
  return fresh;
}
