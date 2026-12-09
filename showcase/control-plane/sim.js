// The live clock of the Control plane example. Each tick moves the sample fleet forward: jobs start, progress and
// finish, agents think, queue for a slot, build and submit, the lander runs its gates, commits arrive, machines heat
// and cool, and a governor steps in at a limit.
import { AGENTS, AGENT_GATES, AGENT_TASKS, BOTS, CHANGES, DECISIONS, FLAGS, FLAG_HISTORY, JOBS, LANDING, MACHINES, NOW, PLACES, PULSE, QUEUE_TOTAL, RUNS, advance, clock, jobOf, machineOf, placeOf, repoOf, runOf, setQueueTotal, windowNow } from "./data.js";

const TICK_MS = 1500;
const STEP = 0.5 / 60;
const BASE = { kestrel: 4, heron: 3, wren: 2 };
const GATES = ["fmt", "clippy", "build", "e2e", "land"];
const GATE_TICKS = 5;
const QUIET = { machine: "wren", every: 110, from: 14, ticks: 26 };
const COMMIT_REPOS = ["parley", "depot", "aerie", "marlin", "gauge", "inkwell", "courier"];
const POOL = [
  ["parley", "clippy", "heron", 9, "free slot, warm cache"],
  ["depot", "check", "heron", 5, "free slot, warm cache"],
  ["marlin", "build", "heron", 14, "free slot, the Android toolchain lives on heron"],
  ["courier", "lint", "Nimbus pods", 6, "public code, owned slots are full"],
  ["inkwell", "build", "Nimbus pods", 8, "public code, owned slots are full"],
  ["aerie", "clippy", "kestrel", 7, "yield mode leaves idle threads for background work"],
  ["gauge", "bench", "heron", 11, "free slot, warm cache"],
  ["cellar", "check", "heron", 8, "sealed code runs on owned machines only"],
  ["parley", "build", "heron", 16, "free slot, warm cache"],
];

let seq = 12;
let ticks = 0;
let extra = Math.max(0, QUEUE_TOTAL - JOBS.filter((j) => j.state === "queued").length);
let batchSeq = 413;
let timer = 0;
let listener = () => {};
const rand = (n) => Math.floor(Math.random() * n);
const drift = (from, to, rate, noise) => from + (to - from) * rate + (Math.random() - 0.5) * noise;
const log = (entry) => DECISIONS.unshift({ at: clock(NOW), ...entry });
const runningOn = (id) => JOBS.filter((j) => j.state === "running" && j.place === id && !j.batch).length;

function capacity(m) {
  const base = BASE[m.id] ?? 0;
  if (m.max) return base;
  return { open: base, yield: Math.min(1, base), rest: 0 }[m.mode] ?? 0;
}

function start(job, minutes) {
  const length = job.at[2] != null && job.at[3] != null ? job.at[3] - job.at[2] : (minutes ?? job.minutes ?? 10) / 60;
  Object.assign(job, { state: "running", waits: null, value: 2, at: [job.at[0], job.at[1], NOW, NOW + length] });
}

function finish(job) {
  JOBS.splice(JOBS.indexOf(job), 1);
  for (const m of MACHINES) {
    if (m.max?.job !== `${job.repo} · ${job.name}`) continue;
    log({ who: "governor", subject: m.id, from: "max", to: m.max.back, why: `${m.max.job} finished` });
    m.max = null;
  }
}

function jobs() {
  for (const job of JOBS.filter((j) => j.state === "running")) {
    job.value = Math.min(100, Math.round(((NOW - job.at[2]) / (job.at[3] - job.at[2])) * 100));
    if (NOW >= job.at[3]) finish(job);
  }
  const emulatorsBusy = JOBS.some((j) => j.state === "running" && j.needs?.Device);
  for (const job of JOBS.filter((j) => j.state === "queued")) {
    const m = machineOf(job.place);
    if (!m) {
      start(job);
      continue;
    }
    if (job.max && !m.max) continue;
    if (job.needs?.Device && emulatorsBusy) continue;
    if (capacity(m) === 0) {
      job.waits = m.id;
      continue;
    }
    if (runningOn(m.id) >= capacity(m)) {
      if (job.waits === m.id) job.waits = null;
      continue;
    }
    start(job);
    break;
  }
  const shown = JOBS.filter((j) => j.state === "queued" && !j.agent).length;
  if (shown < 5 && extra > 0) {
    const [repo, name, place, minutes, reason] = POOL[seq % POOL.length];
    JOBS.push({ id: `j${seq++}`, repo, name, state: "queued", needs: { OS: "Linux", CPU: "8 threads", Memory: "6 GB" }, place, reason, minutes, at: [NOW - 0.05, NOW, null, null] });
    extra -= 1;
  }
  if (ticks % 7 === 0 && extra < 9) extra += 1 + rand(2);
  setQueueTotal(JOBS.filter((j) => j.state === "queued").length + extra);
}

function commits() {
  if (ticks % 6 !== 3) return;
  const repo = COMMIT_REPOS[rand(COMMIT_REPOS.length)];
  const entry = LANDING.commits.find((c) => c.repo === repo);
  if (entry) entry.count += 1;
  else LANDING.commits.push({ repo, count: 1, agents: [`chat:${(0x1000 + rand(0xefff)).toString(16)}`], note: null });
}

function lander() {
  for (const batch of [...LANDING.batches]) {
    batch.age = (batch.age ?? 0) + 1;
    if (batch.state === "failed") {
      if (batch.age < GATE_TICKS * 3) continue;
      const failed = batch.gates.find(([, s]) => s === "failed");
      failed[1] = "running";
      Object.assign(batch, { state: "running", age: 0, fixed: true });
      batch.fixer.state = "done";
      continue;
    }
    if (batch.age < GATE_TICKS) continue;
    batch.age = 0;
    const at = batch.gates.findIndex(([, s]) => s === "running");
    const fails = at >= 2 && at <= 3 && !batch.fixed && Number(batch.id) % 3 === 0;
    if (fails) {
      batch.gates[at][1] = "failed";
      Object.assign(batch, { state: "failed", fixer: { agent: `fixer:${59 + rand(30)}`, state: "running", note: `Fixing the ${batch.gates[at][0]} failure`, at: [NOW, NOW + 0.3] } });
      LANDING.landed.failed += 1;
      LANDING.landed.fixers += 1;
      continue;
    }
    batch.gates[at][1] = "done";
    if (at + 1 < batch.gates.length) {
      batch.gates[at + 1][1] = "running";
      continue;
    }
    LANDING.batches.splice(LANDING.batches.indexOf(batch), 1);
    LANDING.landed.total += batch.commits;
    LANDING.lastLanded = NOW;
  }
  const waiting = LANDING.commits.reduce((n, c) => n + c.count, 0);
  if (LANDING.batches.some((b) => b.state === "running") || waiting < 3) return;
  const repos = LANDING.commits.map((c) => c.repo).slice(0, 3).join(", ");
  LANDING.commits.length = 0;
  LANDING.batches.unshift({ id: String(batchSeq++), repos, commits: waiting, state: "running", machine: "heron", gates: GATES.map((g, i) => [g, i === 0 ? "running" : null]), at: [NOW, NOW + 0.4], age: 0 });
}

function machines() {
  for (const m of MACHINES) {
    if (!(m.id in BASE)) {
      m.temp = Math.round(drift(m.temp, m.id === "finch" ? 81 : m.temp, 0.3, m.id === "finch" ? 3 : 1.2));
      m.cpu = Math.max(2, Math.round(drift(m.cpu, m.cpu, 0, 4)));
      if (m.id === "finch") m.fault = `Running hot: ${m.temp}°C under build load, throttled`;
      continue;
    }
    const used = JOBS.filter((j) => j.state === "running" && j.place === m.id).length;
    const cap = capacity(m);
    m.slots = [Math.min(used, Math.max(cap, used)), Math.max(cap, used)];
    m.queued = JOBS.filter((j) => j.state === "queued" && j.place === m.id).length;
    const owner = m.owner ? 38 : 0;
    m.cpu = Math.max(2, Math.min(100, Math.round(drift(m.cpu, owner + 6 + used * 29, 0.35, 5))));
    m.mem = Math.max(8, Math.min(96, Math.round(drift(m.mem, 22 + used * 17 + owner / 2, 0.3, 3))));
    const ambient = m.id === "heron" ? 65 : m.id === "kestrel" ? 46 : 34;
    m.temp = Math.round(drift(m.temp, ambient + m.cpu * (m.id === "heron" ? 0.33 : 0.42), 0.3, 1.5));
    m.resting = cap === 0 && used === 0 && !m.owner;
    if (m.id !== "heron") continue;
    const limit = m.tempLimit ?? 100;
    if (m.temp >= limit && m.mode === "open" && !m.max) {
      log({ who: "governor", subject: m.id, from: "open", to: "yield", why: `CPU reached ${m.temp}°C, the limit is ${limit}°C` });
      Object.assign(m, { mode: "yield", modeBy: "governor", modeWhy: `CPU reached ${m.temp}°C`, modeSince: clock(NOW), cooling: true });
    } else if (m.cooling && m.temp < 90 && m.mode === "yield") {
      log({ who: "governor", subject: m.id, from: "yield", to: "open", why: `CPU is back under 90°C` });
      Object.assign(m, { mode: "open", modeBy: "governor", modeWhy: "Cooled under 90°C", modeSince: clock(NOW), cooling: false });
    }
    m.tone = m.temp >= limit ? "danger" : m.temp >= limit - 4 ? "warning" : null;
    m.fault = m.cooling ? `CPU at ${m.temp}°C: no new job starts until it is under 90°C` : m.tone ? `CPU at ${m.temp}°C of a ${limit}°C limit` : null;
    if (m.cooling && !m.tone) m.tone = "pending";
  }
}

const THINK = [24, 54];
const between = ([min, max]) => min + rand(max - min);
const queuedAt = (place) => JOBS.filter((j) => j.state === "queued" && j.place === place).length;
let changeSeq = 10;

function think(a, step = "") {
  Object.assign(a, { place: a.home, doing: a.home === "pods" || a.home === "cloud" ? "working" : "thinking", step, since: NOW, left: between(THINK), job: null, heat: Math.max(a.heat, 0.3) });
}

function check(a) {
  const run = runOf(a.run);
  const gate = AGENT_GATES[rand(AGENT_GATES.length)];
  if (a.home === "pods" || a.home === "cloud") return Object.assign(a, { doing: "building", step: gate, since: NOW, left: 4 + rand(5), heat: 0.4 });
  if ((run.repo === "parley" || run.repo === "marlin") && Math.random() < 0.15) return Object.assign(a, { place: "emulators", doing: "waiting", step: "an emulator", since: NOW, heat: 0 });
  const outside = repoOf(run.repo).cls === "public" || run.repo === "parley";
  const place = queuedAt("heron") < 6 || !outside ? (repoOf(run.repo).cls !== "sealed" && Math.random() < 0.2 ? "kestrel" : "heron") : "pods";
  const name = placeOf(place).job;
  const id = `j${seq++}`;
  JOBS.push({ id, agent: a.id, repo: run.repo, name: `${gate}, ${a.id}`, state: "queued", needs: { OS: "Linux", CPU: "8 threads", Memory: "6 GB" }, place: name, minutes: 2 + rand(3), reason: place === "pods" ? "parley names Nimbus as an outside service; owned slots are full" : `${name} has the toolchain and a warm cache`, at: [NOW, NOW, null, null] });
  Object.assign(a, { place, doing: "waiting", step: `a slot on ${name}`, since: NOW, job: id, heat: 0, gate });
}

function checked(a) {
  if (Math.random() < 0.1) return Object.assign(a, { doing: "failed", step: `failed at ${a.gate ?? a.step}`, since: NOW, left: 6 + rand(6), failed: a.failed + 1, job: null, heat: 0 });
  a.builds += 1;
  if (a.builds < a.need) return think(a);
  CHANGES.push({ id: `c${changeSeq++}`, run: a.run, agent: a.id, status: "running", step: "compile check", since: NOW, left: 8 + rand(8) });
  Object.assign(a, { builds: 0, need: 1 + rand(2), task: AGENT_TASKS[rand(AGENT_TASKS.length)] });
  think(a);
}

const NEW_FLAGS = [
  { id: "f18", urgency: "normal", source: "agent", repo: "parley", text: "Stats overlay reads the bitrate of the wrong stream", by: "agent a22", evidence: "Found while working on tile sizing; out of scope for that task" },
  { id: "f19", urgency: "urgent", source: "ring", repo: "aerie", text: "finch ring failed at the health check", by: "the finch ring", evidence: "aerie-hub did not answer within 20 s; the build before it is back" },
  { id: "f20", urgency: "low", source: "log", repo: "marlin", text: "Android drops 37 frames on the first scroll", by: "the Marlin app", evidence: "Frame timer: skipped 37 frames, 19 devices in 24 h" },
];
let flagRuns = 0;

function claim(flag, why) {
  const id = `r${RUNS.length + 1}`;
  flagRuns += 1;
  RUNS.push({ id, repo: flag.repo ?? "aerie", title: flag.text, kind: "flag run", by: "engine", flag: flag.id, started: NOW, tasks: 1, landed: 0, refused: 0, hist: Array(12).fill(0) });
  AGENTS.push({ id: `y${String(flagRuns).padStart(2, "0")}`, run: id, home: "lumen", place: "lumen", doing: "thinking", account: `lumen-${3 + rand(2)}`, model: "lumen-large", task: "find the cause", step: "", since: NOW, heat: 0.6, hist: Array(12).fill(0), tokens: 0, landed: 0, failed: 0, builds: 0, need: 1, left: between(THINK), quota: false });
  Object.assign(flag, { state: "claimed", run: id, claimedAt: NOW });
  log({ who: "engine", repo: flag.repo, subject: flag.repo ? `${flag.repo} · ${flag.text}` : flag.text, from: "open", to: "claimed by a run", why });
}

function flags() {
  const w = windowNow();
  const windowed = () => FLAGS.filter((x) => x.state === "claimed" && x.windowed).length;
  for (const flag of [...FLAGS]) {
    const run = flag.run ? runOf(flag.run) : null;
    if (run && run.landed >= run.tasks) {
      FLAGS.splice(FLAGS.indexOf(flag), 1);
      FLAG_HISTORY.unshift({ at: clock(NOW), source: flag.source, repo: flag.repo, text: flag.text, to: "resolved", result: "Its run landed the fix" });
    } else if (flag.state === "open" && flag.urgency === "urgent" && flagRuns < 4) {
      if ((flag.left = (flag.left ?? 3) - 1) <= 0) claim(flag, flag.promoted ? "Promoted by the owner" : "Urgent flags run at once");
    } else if (flag.state === "open" && w.open && flagRuns < 4 && windowed() < 4 && ticks % 5 === 0) {
      flag.windowed = true;
      claim(flag, `The ${clock(w.at)} window is open`);
    }
  }
  if (ticks % 30 === 18 && NEW_FLAGS.length) FLAGS.unshift({ ...NEW_FLAGS.shift(), at: NOW, state: "open" });
}

function bots() {
  const { pass } = BOTS;
  if (!pass || ticks % 2 !== 0) return;
  pass.step += 1;
  if (pass.step < 4) return;
  BOTS.passes.unshift([pass.at, true]);
  BOTS.last = { build: "parley 9d02e71", why: `a pass started by ${pass.by}`, at: pass.at, took: "7.9 s", steps: [["done", "0.4 s of 1 s"], ["done", "0.8 s of 1 s, 28 of 28"], ["done", "4.4 s of 5 s, every profile heard"], ["done", "2.2 s of 3 s, no flag"]], flagged: [] };
  BOTS.pass = null;
}

function agents() {
  const testing = () => AGENTS.filter((a) => a.doing === "testing").length;
  for (const a of AGENTS) {
    a.beat = false;
    const job = a.job ? jobOf(a.job) : null;
    if (a.doing === "thinking" || a.doing === "working") {
      a.heat = Math.max(0.12, Math.min(1, drift(a.heat, 0.25 + Math.random() * 0.8, 0.35, 0.15)));
      a.beat = Math.random() < a.heat * 0.45;
      a.tokens += Math.round(a.heat * 4);
      if ((a.left -= 1) > 0) continue;
      const full = AGENTS.filter((x) => x.quota).length;
      if (a.home === "lumen" && full < 2 && Math.random() < 0.06) Object.assign(a, { doing: "waiting", quota: true, account: `lumen-${1 + rand(2)}`, step: "a 5-hour window on its account", since: NOW, left: 10 + rand(10), heat: 0 });
      else check(a);
    } else if (a.quota) {
      if ((a.left -= 1) > 0) continue;
      Object.assign(a, { quota: false, account: `lumen-${3 + rand(2)}` });
      think(a, "moved to another account");
    } else if (a.doing === "waiting" && a.place === "emulators") {
      if (testing() < 2) Object.assign(a, { doing: "testing", step: "e2e", gate: "e2e", since: NOW, left: 5 + rand(5), heat: 0.4 });
    } else if (a.doing === "waiting") {
      if (!job) checked(a);
      else if (job.state === "running") Object.assign(a, { doing: "building", step: a.gate ?? job.name.split(",")[0], since: NOW, heat: 0.4 });
    } else if (a.doing === "building" && a.job) {
      if (!job) checked(a);
    } else if (a.doing === "building" || a.doing === "testing") {
      if ((a.left -= 1) <= 0) checked(a);
    } else if (a.doing === "failed") {
      if ((a.left -= 1) <= 0) think(a, "fixing its failure");
    } else if (a.doing === "idle") {
      if ((a.left -= 1) <= 0 && Math.random() < 0.3) think(a);
    }
  }
  for (const c of [...CHANGES]) {
    if ((c.left -= 1) > 0) {
      if (c.status === "running" && c.left < 6) c.step = `in batch ${LANDING.batches[0]?.id ?? batchSeq}`;
      continue;
    }
    const run = runOf(c.run);
    if (c.status === "running" && Math.random() < 0.12) {
      Object.assign(c, { status: "failed", step: "failed its compile check, back to its author", left: 8 });
      run.refused += 1;
      continue;
    }
    if (c.status === "running") {
      run.landed = Math.min(run.tasks, run.landed + 1);
      const author = AGENTS.find((a) => a.id === c.agent);
      if (author) author.landed += 1;
      run.beat = NOW;
    }
    CHANGES.splice(CHANGES.indexOf(c), 1);
  }
  if (ticks % 8 !== 0) return;
  for (const a of AGENTS) {
    a.hist.push(Math.round(a.heat * 9));
    a.hist.shift();
  }
  for (const p of PLACES) {
    const here = p.id === "lander" ? CHANGES.length : AGENTS.filter((a) => a.place === p.id).length;
    p.hist.push(Math.min(9, Math.round(here / (p.id === "lumen" ? 3 : 1))));
    p.hist.shift();
  }
  for (const run of RUNS) {
    run.hist.push(Math.min(9, Math.round(AGENTS.filter((a) => a.run === run.id).reduce((n, a) => n + a.heat, 0) / 2)));
    run.hist.shift();
  }
}

function tracers() {
  const m = machineOf(QUIET.machine);
  const at = ticks % QUIET.every;
  if (at === QUIET.from) m.quiet = NOW;
  if (at === QUIET.from + QUIET.ticks) m.quiet = null;
}

function tick() {
  const before = NOW;
  advance(STEP);
  ticks += 1;
  for (const m of MACHINES) for (const block of m.day ?? []) if (block[1] === before) block[1] = NOW;
  for (const agent of LANDING.overlap.agents) for (const block of agent.blocks) if (block[1] === before) block[1] = NOW;
  jobs();
  agents();
  bots();
  flags();
  commits();
  lander();
  machines();
  tracers();
  if (ticks % 8 === 0) {
    PULSE.queue.push(QUEUE_TOTAL);
    PULSE.queue.shift();
  }
  listener();
}

export const isLive = () => timer !== 0;
export function setLive(on) {
  clearInterval(timer);
  timer = on ? setInterval(tick, TICK_MS) : 0;
}
/** Start the clock; fn runs after every tick. The clock stops while the tab is hidden. */
export function live(fn) {
  listener = fn;
  let wanted = true;
  setLive(true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      wanted = isLive();
      setLive(false);
    } else if (wanted) setLive(true);
  });
}
