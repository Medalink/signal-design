// Flow: the continuous flow as a board. Every system a change passes through is a node, its steps, gates and
// rings are the ports on its bottom edge, and a cable is one hop. Failures return to flags up the trunk on the
// right. The board is live: commits step through ship, batches sit at their gates, and a square travels a cable
// each time something really moves. A lens changes what the cables and readouts say; Devices shows every
// device at once. Pressing anything lights how a change gets there.
import { ACCOUNTS, AGENTS, BOTS, BUILD, CHANGES, DETECTORS, FLAGS, FLAG_TOTALS, JOBS, LANDING, LOOP, MACHINES, NOW, QUEUE_TOTAL, RUNS, WINDOWS, clock, runOf, windowNow } from "./data.js";
import { LINKS, NODES, PORTS, ROWS, endOf, flowOf, linkOf, nodeOf, nodesAt, placeOf, upstream } from "./flow-data.js";
import { deviceCables, devicesHtml } from "./flow-devices.js";
import { COUNTS, EDGE_MINUTES, EVENTS, LAB_MINUTES, buildNow, runKind, shipStep, sinceLanding, watch } from "./flow-live.js";
import { esc, meterRow, pageHead, tone } from "./parts.js";
import { boardOf, cableKeyHtml, cellsHtml, factsHtml, idOf, kindOf, lanesUnder, lensSeg, mark, nodeHtml, panelHtml, pickLink, portSample, rowHtml, sampleHtml, zoneHtml } from "./topo-parts.js";
import { sendPacket } from "./topo.js";

export const live = true;

const LENSES = [
  ["health", "Health", "What is running, waiting or wrong now"],
  ["time", "Time", "How long each hop and each step takes at the median"],
  ["volume", "Volume", "How many a day move over each cable"],
  ["devices", "Devices", "Every device at once, and what runs on each now"],
];
const PACKET_GAP_MS = 450;
let lens = "health";
let pick = null;
const outbox = [];

const loop = (id) => LOOP.find((stage) => stage.id === id).value;
const span = (text, t) => `<span${tone(t)}>${esc(text)}</span>`;
const isOpen = (flag) => flag.state === "open";
const flagsFrom = (source) => FLAGS.filter((f) => f.source === source);
const urgentFrom = (source) => flagsFrom(source).find((f) => f.urgency === "urgent");
const batchesIn = (state) => LANDING.batches.filter((b) => b.state === state);
const gateIn = (batch, state) => batch.gates.find(([, s]) => s === state)?.[0];
const botChecks = () => DETECTORS.filter((d) => d.by === "Bots");
const fullAccounts = () => ACCOUNTS.filter((a) => a.five >= 100).length;
const shipsToday = () => LANDING.landed.total + LANDING.landed.failed;
const stoppedToday = () => Object.values(PORTS.ship).reduce((sum, [, , n]) => sum + n, 0);
const waits = (link) => (link.waits === "window" ? !windowNow().open : Boolean(link.waits));
const ageOf = (at) => {
  const minutes = Math.max(0, Math.round((NOW - at) * 60));
  return minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`;
};
const minutesLeft = (total, t) => `${Math.max(1, Math.ceil(total - t))} min left`;
const eventsAt = (...nodes) => EVENTS.filter((e) => nodes.includes(e.node));
const SOURCE_OF = { alerts: "alert", logs: "log", storage: "storage" };
const COUNT_WORD = { you: "Asks today", flags: "Raised today", agents: "Ships today", ship: "Stopped today", lander: "Failed today", rings: "Runs today", lab: "Runs today", aerie: "Flags today" };
const CELL = { thinking: "think", working: "think", building: "run", testing: "run", waiting: "wait", failed: "fail", idle: "idle" };
const cellsOf = (agents, word) => cellsHtml(agents.map((a) => ({ state: CELL[a.doing], beat: a.beat })), `${agents.length} ${word}, ${agents.filter((a) => a.doing === "waiting").length} waiting, ${agents.filter((a) => a.doing === "failed").length} failed`);
const agentsOf = (kind) => AGENTS.filter((a) => runKind(runOf(a.run)) === kind);

function lit() {
  if (!pick) return null;
  const id = idOf(pick);
  const ends = (links) => links.flatMap((l) => [...nodesAt(endOf(l.from)), ...nodesAt(l.to)]);
  if (kindOf(pick) === "link") return { links: new Set([id]), nodes: new Set(ends([linkOf(id)])) };
  const node = endOf(id);
  const own = kindOf(pick) === "port" ? LINKS.filter((l) => l.from === id || (l.from === node && id === `${node}:${l.to}`)) : LINKS.filter((l) => nodesAt(endOf(l.from)).includes(node) || nodesAt(l.to).includes(node));
  const links = [...upstream(node), ...own];
  return { links: new Set(links.map((l) => l.id)), nodes: new Set([node, ...ends(links)]) };
}

function ringsNow() {
  const t = sinceLanding();
  const build = buildNow();
  if (t == null) return { t, build, text: `Every ring passed on ${build}` };
  if (t < LAB_MINUTES) return { t, build, text: `lab and edge run on ${build}` };
  return { t, build, text: t < EDGE_MINUTES ? `edge runs on ${build}, lab passed` : `Every ring passed on ${build}` };
}

const NOW_OF = {
  you: () => {
    const chats = RUNS.filter((r) => r.by === "owner");
    return {
      spec: `${chats.length} asks open, ${FLAGS.filter((f) => f.owner).length} issues filed today`,
      list: chats.slice(0, 3).map((r) => ({ key: `you:${r.id}`, t: r.landed >= r.tasks ? "success" : null, lead: r.repo, text: r.title, end: `${r.landed} of ${r.tasks}` })),
      time: span("A run starts in the same minute"), volume: span("22 asks and 100 issues a day"),
    };
  },
  flags: () => {
    const open = FLAGS.filter(isOpen);
    const urgent = open.filter((f) => f.urgency === "urgent").length;
    const newest = [...FLAGS].sort((a, b) => (b.urgency === "urgent") - (a.urgency === "urgent") || b.at - a.at).slice(0, 3);
    return {
      spec: `${open.length} open, ${FLAGS.length - open.length} with a run`,
      health: urgent ? span(`${urgent} urgent and open`, "danger") : "",
      list: newest.map((f) => ({ key: `flag:${f.id}`, t: f.urgency === "urgent" ? "danger" : null, lead: f.repo ?? "fleet", text: f.text, end: f.state === "claimed" ? "has a run" : ageOf(f.at) })),
      time: span(`Raised in ${loop("flagged")}, fixed in ${loop("fixed")}`), volume: span(`${FLAG_TOTALS.raised} raised, ${FLAG_TOTALS.resolved} resolved`),
    };
  },
  engine: () => {
    const w = windowNow();
    const shut = w.at != null && !w.open;
    return {
      t: shut ? "pending" : null,
      spec: w.open ? `Window ${clock(w.at)} is open, ${WINDOWS.used[w.at]} of ${WINDOWS.starts} starts used` : `Next window at ${clock(w.next)}`,
      note: shut ? (w.hot ? "heron is too warm to open the window." : "Too few AI accounts have quota to open the window.") : null,
      list: eventsAt("engine").slice(0, 2).map((e) => ({ key: `engine:${e.id}`, t: "accent", text: e.text.replace("A run started for: ", ""), end: clock(e.at) })),
      time: span("8 s to a fresh worktree"), volume: span("131 runs started a day"),
    };
  },
  agents: () => {
    const busiest = [...RUNS].map((r) => [r, AGENTS.filter((a) => a.run === r.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return {
      spec: `${AGENTS.length} agents on ${RUNS.length} runs, ${AGENTS.filter((a) => a.doing === "waiting").length} wait`,
      cells: cellsOf(AGENTS, "agents"),
      list: busiest.map(([r, n]) => ({ key: `run:${r.id}`, t: r.beat && NOW - r.beat < 2 / 60 ? "success" : null, lead: r.repo, text: r.title, end: `${n} on it, ${r.landed} of ${r.tasks}` })),
      time: span("Every run ends in ship"), volume: span("153 ships a day"),
    };
  },
  roster: () => ({ spec: "Synced to 4 machines at 20:02" }),
  secrets: () => ({ spec: "All keys on finch, none in a repo" }),
  baton: () => ({ spec: `${COUNTS.turns.toLocaleString("en-US")} turns recorded today` }),
  ws: () => ({ spec: `${AGENTS.length} worktrees open, 4 parked` }),
  "fleet slot": () => ({ spec: `${JOBS.filter((j) => j.state === "running").length} jobs run, ${QUEUE_TOTAL} wait` }),
  "AI proxy": () => ({ t: fullAccounts() ? "warning" : null, spec: `${COUNTS.requests.toLocaleString("en-US")} requests. ${fullAccounts()} of ${ACCOUNTS.length} accounts full` }),
  ship: () => {
    const inside = CHANGES.filter((c) => shipStep(c) >= 0).length;
    return { spec: `${inside} in ship now. ${shipsToday()} today, ${stoppedToday()} stopped`, time: span("23 s for all twelve steps"), volume: span(`${shipsToday()} in, ${stoppedToday()} stopped`) };
  },
  judge: () => ({ spec: `${shipsToday()} read today, 1 held`, list: [{ key: "judge:held", t: "pending", lead: "Held", text: "depot, rename the clean-up flag" }], time: span("11 s a ship"), volume: span("1 held a day") }),
  lander: () => {
    const [now] = batchesIn("running");
    const [bad] = batchesIn("failed");
    const waiting = LANDING.commits.reduce((n, c) => n + c.count, 0);
    return {
      t: bad ? "warning" : null,
      spec: now ? `Batch ${now.id}: ${now.commits} changes of ${now.repos}` : "No batch is running",
      health: span(waiting ? `${waiting} wait for the next batch: ${LANDING.commits.map((c) => `${c.repo} ${c.count}`).join(", ")}` : "Nothing waits for a batch"),
      note: bad ? `Batch ${bad.id} failed at ${gateIn(bad, "failed")}. ${bad.fixer.agent} is on it.` : null,
      time: span(`${loop("landed")} from commit to main`), volume: span(`${LANDING.landed.total} landed, ${LANDING.landed.failed} failed`),
    };
  },
  main: () => ({
    spec: `${LANDING.landed.total} landed today`,
    health: span(`Newest: ${BUILD.repo} ${buildNow()}`),
    time: span("The flow engine hears at once"), volume: span("132 commits a day"),
  }),
  rings: () => {
    const failed = flagsFrom("ring").length;
    const { text } = ringsNow();
    return { t: failed ? "warning" : null, spec: text, health: failed ? span(`${failed} failed: inkwell's visual diff`, "danger") : "", time: span(`${loop("live")} to the real app`), volume: span("311 ring runs a day") };
  },
  lab: () => {
    const { t, build } = ringsNow();
    const [fault] = t == null ? botChecks().flatMap((d) => d.failed ?? []) : [];
    const meter = t == null || t >= EDGE_MINUTES ? "" : t < LAB_MINUTES ? meterRow("Install", (t / LAB_MINUTES) * 100, minutesLeft(LAB_MINUTES, t), { warn: null }) : meterRow("e2e", ((t - LAB_MINUTES) / (EDGE_MINUTES - LAB_MINUTES)) * 100, minutesLeft(EDGE_MINUTES, t), { warn: null });
    return { t: fault ? "danger" : null, spec: t == null ? `${BUILD.repo} ${build}, live at ${clock(BUILD.live)}` : `${BUILD.repo} ${build}`, note: fault ?? null, meters: meter, time: span(`${loop("exercised")}, bots ${BOTS.last.took}`), volume: span("132 builds a day") };
  },
  edge: () => {
    const { t, build } = ringsNow();
    const running = t != null && t < EDGE_MINUTES;
    const done = running ? null : "success";
    return { spec: running ? `Building ${build}` : t == null ? "Passed at 19:12" : `Passed on ${build}`, list: [{ key: "edge:windows", t: done, lead: "Windows", text: running ? "building" : "built and installed" }, { key: "edge:android", t: done, lead: "Android", text: running ? "waits for Windows" : "built and installed" }], meters: running ? meterRow("Build", (t / EDGE_MINUTES) * 100, minutesLeft(EDGE_MINUTES, t), { warn: null }) : "", time: span("9 min"), volume: span("132 builds a day") };
  },
  relay: () => {
    const flag = urgentFrom("log");
    const behind = sinceLanding() != null;
    return { t: flag ? "danger" : null, spec: `${BUILD.sha} since ${clock(BUILD.live)}`, health: behind ? span("A newer build waits for a promote", "pending") : "", note: flag?.text ?? null, list: [{ key: "relay:calls", t: flag ? "danger" : "success", lead: "Calls", text: flag ? "503 no capacity, 9 times" : "all answered" }, { key: "relay:build", lead: "Build", text: behind ? "1 behind main" : "the newest on main" }], time: span("After edge, on a promote"), volume: span("6 promotes a day") };
  },
  release: () => ({ spec: "Published today at 15:30", list: [{ key: "release:desktop", t: "success", lead: "Desktop", text: "Windows and macOS" }, { key: "release:phones", t: "success", lead: "Phones", text: "Android. iOS waits" }], time: span("Once a day"), volume: span("1 a day") }),
  ios: () => ({ t: "pending", spec: "Last passed at 16:40", note: "Waits for wren, which rests on battery.", list: [{ key: "ios:build", t: "pending", lead: "parley", text: "ios build, queued 54 min" }], time: span("12 min when wren is up"), volume: span("14 builds a day") }),
  aerie: () => ({
    spec: `${MACHINES.length} machines report every 10 s`,
    list: MACHINES.map((m) => ({ key: `seen:${m.id}`, t: m.quiet != null ? "pending" : m.tone, lead: m.id, text: m.quiet != null ? "no report" : `${m.temp}°C, CPU ${m.cpu}%` })),
    time: span(`A flag in ${loop("flagged")}`), volume: span("36 flags a day"),
  }),
  shipbot: () => {
    const [post] = eventsAt("main", "ship");
    const [urgent] = FLAGS.filter((f) => f.urgency === "urgent");
    return {
      spec: "Three channels in parley",
      list: [
        { key: "post:ships", t: post ? "success" : null, lead: "#landings", text: post?.text ?? "Nothing yet", end: post ? clock(post.at) : "" },
        { key: "post:incidents", t: urgent ? "danger" : null, lead: "#alerts", text: urgent?.text ?? "Quiet", end: urgent ? clock(urgent.at) : "" },
        { key: "post:judge", lead: "#holds", text: "Held: depot, rename the clean-up flag", end: "19:31" },
      ],
      time: span("2 s"), volume: span("176 posts a day"),
    };
  },
};

const sayOf = (link) => (lens === "time" ? link.takes : lens === "volume" ? (link.daily ? `${link.daily} a day` : "") : link.say);

function shipPort(n) {
  const at = nodeOf("ship").ports.indexOf(n);
  const here = CHANGES.filter((c) => shipStep(c) === at);
  const stopped = n === "gates" ? CHANGES.filter((c) => c.status === "failed") : [];
  if (stopped.length) return ["fail", stopped[0].agent];
  if (here.length) return ["run", here.length > 1 ? `${here[0].agent} +${here.length - 1}` : here[0].agent];
  return ["up", ""];
}

function ringPort(n) {
  const { t } = ringsNow();
  if (n === "lab") return t != null && t < LAB_MINUTES ? ["run", `${Math.round((t / LAB_MINUTES) * 100)}%`] : ["up", ""];
  if (n === "edge") return t != null && t < EDGE_MINUTES ? ["run", `${Math.round((t / EDGE_MINUTES) * 100)}%`] : ["up", ""];
  if (n === "relay") return t != null && t < EDGE_MINUTES ? ["down", "needs edge"] : ["up", "ready"];
  if (n === "diff") return [flagsFrom("ring").length ? "fail" : "up", "inkwell"];
  return { release: ["up", "15:30"], ios: ["down", "waits"], nightly: ["up", "3 rings"], weekly: ["up", "upgrades"] }[n];
}

function labPort(n) {
  const { t } = ringsNow();
  if (n === "ios") return ["down", "waits"];
  const checks = n === "bots" ? botChecks() : DETECTORS.filter((d) => d.id === n);
  const total = checks.reduce((sum, d) => sum + d.total, 0);
  if (t == null) {
    const done = checks.reduce((sum, d) => sum + d.done, 0);
    return [checks.some((d) => d.failed) ? "fail" : done < total ? "run" : "up", `${done} of ${total}`];
  }
  if (t < LAB_MINUTES) return ["down", "install"];
  const share = n === "bots" ? 1 : Math.min(1, (t - LAB_MINUTES) / (n === "desktop" ? 2.2 : EDGE_MINUTES - LAB_MINUTES));
  return [share < 1 ? "run" : "up", `${Math.round(total * share)} of ${total}`];
}

function portNow(node, n) {
  if (node === "you") return ["up", `${RUNS.filter((r) => r.by === "owner").length} open`];
  if (node === "flags") return ["up", String(FLAGS.filter((f) => f.urgency === n).length)];
  if (node === "agents") return ["up", String(n === "finding" ? flagsFrom("agent").length : agentsOf(n).length)];
  if (node === "ship") return shipPort(n);
  if (node === "rings") return ringPort(n);
  if (node === "lab") return labPort(n);
  if (node === "lander") {
    const bad = batchesIn("failed").filter((b) => gateIn(b, "failed") === n);
    const here = batchesIn("running").filter((b) => gateIn(b, "running") === n);
    if (bad.length) return ["fail", bad[0].id];
    if (here.length) return ["run", here[0].id];
    return ["up", ""];
  }
  const source = SOURCE_OF[n];
  return [urgentFrom(source) ? "fail" : "up", String(flagsFrom(source).filter(isOpen).length)];
}

function port(node, n, on) {
  const ref = `${node}:${n}`;
  const key = `port:${ref}`;
  const [what, takes, count] = PORTS[node][n];
  const [state, now] = portNow(node, n);
  const links = LINKS.filter((l) => l.from === ref);
  return { ref, n, state, key, pressed: pick === key, peer: lens === "time" ? takes : lens === "volume" ? String(count) : now, lit: on && links.some((l) => on.links.has(l.id)), label: `${n}${now ? `, ${now}` : ""}: ${what}` };
}

function node(id, on) {
  const n = nodeOf(id);
  const now = NOW_OF[id]();
  const up = LINKS.find((l) => l.to === id && !l.side && !l.back);
  const lead = n.kind === "target" || n.kind === "lab";
  return nodeHtml({
    id, name: n.name, kind: n.kind, icon: n.icon, role: lead ? null : n.role, t: now.t, pressed: pick === `node:${id}`, mark: mark(on, id),
    after: LINKS.some((l) => l.side && l.to === id),
    up: up ? sayOf(up) : null,
    spec: lead ? `${n.role[0].toUpperCase()}${n.role.slice(1)}. ${now.spec}` : now.spec,
    read: now[lens] ?? "",
    note: now.note,
    cells: now.cells,
    list: now.list,
    meters: now.meters,
    ports: n.ports?.map((p) => port(id, p, on)),
    portsLabel: `Steps of ${n.name ?? id}`,
  });
}

const feed = () => panelHtml({ title: "Happening now", body: `<ol class="sd-topo-feed" aria-live="off">${EVENTS.slice(0, 8).map((e) => `<li data-key="${e.id}"><time>${clock(e.at)}</time><span>${esc(e.text)}</span>${pickLink(`node:${e.node}`, nodeOf(e.node).name ?? e.node)}</li>`).join("")}</ol>` });

const about = (text) => `<p class="sd-topo-panel-text">${esc(text)}</p>`;
const action = (page) => (page ? `<div class="sd-topo-panel-actions"><a class="sd-btn sd-btn-sm" href="${page[0]}">${esc(page[1])}</a></div>` : "");

function pickedNode(id) {
  const n = nodeOf(id);
  const now = NOW_OF[id]();
  return panelHtml({ title: n.name ?? id, sub: n.role, t: now.t, clear: pick, body: `${about(n.what)}${factsHtml([["Runs on", esc(n.on.map((p) => placeOf(p).name).join(", "))], now.time && ["Takes", now.time], now.volume && ["Volume", now.volume]])}${action(n.page)}` });
}

function pickedPort(ref) {
  const [id, n] = ref.split(":");
  const [what, takes, count] = PORTS[id][n];
  const [link] = LINKS.filter((l) => l.from === ref);
  const [, now] = portNow(id, n);
  return panelHtml({ title: `${nodeOf(id).name ?? id}: ${n}`, clear: pick, body: `${about(what)}${factsHtml([
    takes && ["Takes", esc(takes)],
    [COUNT_WORD[id], String(count)],
    now && ["Now", esc(now)],
    link && [link.back ? "Raises" : "Leads to", link.back ? pickLink(`link:${link.id}`, link.say) : pickLink(`node:${link.to}`, nodeOf(link.to).name ?? link.to)],
  ])}` });
}

function pickedLink(id) {
  const link = linkOf(id);
  const [from, to] = flowOf(link);
  const raised = link.source ? flagsFrom(link.source) : [];
  const [first] = raised.filter((f) => f.urgency === "urgent").concat(raised);
  return panelHtml({ title: `${from} to ${to}`, sub: link.back ? `Comes back as ${link.say}` : link.say, t: link.back && urgentFrom(link.source) ? "danger" : null, clear: pick, body: `${factsHtml([
    link.takes && ["Takes", esc(link.takes)],
    link.daily ? ["A day", String(link.daily)] : null,
    link.source && ["Open now", `${raised.filter(isOpen).length} of ${raised.length}`],
    first && ["Newest", esc(first.text)],
    waits(link) && ["Waits", esc(link.waits === "window" ? `for the window at ${clock(windowNow().next)}` : "for wren, which rests on battery")],
  ])}${action(link.source ? ["#flags", "Flags page"] : null)}` });
}

const PICKED = { node: pickedNode, port: pickedPort, link: pickedLink };
const picked = () => `<div class="sd-topo-side">${pick ? PICKED[kindOf(pick)](idOf(pick)) : feed()}</div>`;

const cableKey = () => cableKeyHtml({ id: "cp-flow-key-h", title: "Cables and ports", across: true, rows: [
  [sampleHtml("", 2), "A change moving forward"],
  [sampleHtml(' data-kind="return"', 1.5), "A failure coming back as a flag"],
  [sampleHtml(' data-kind="return" data-state="fault"', 1.5), "One that raised an urgent flag"],
  [sampleHtml(' data-state="down"', 2), "Waits for a window or a machine"],
  [sampleHtml(' data-kind="note"', 1.25), "A report to Aerie"],
  [`<svg class="sd-topo-sample" viewBox="0 0 44 12" aria-hidden="true"><rect x="18" y="2.5" width="7" height="7" fill="currentColor"/></svg>`, "One thing that moved just now"],
  [portSample("up"), "A step, a gate, a ring or a kind of run"],
  [portSample("run"), "Something is at it now"],
  [portSample("fail"), "Failed"],
  [portSample("down"), "Waiting"],
] });

function item(it, on) {
  if (it === "pick") return picked();
  if (typeof it === "string") return node(it, on);
  return zoneHtml({ id: it.zone, title: it.title, meta: it.meta, inner: it.nodes.map((id) => node(id, on)).join("") });
}

const idsIn = (row) => row.map((it) => (typeof it === "string" ? it : it.zone));

function headline() {
  const urgent = FLAGS.filter((f) => f.urgency === "urgent");
  return [`${LANDING.landed.total} changes landed today.`, `${AGENTS.length} agents at work. ${urgent.length} flags are urgent.`];
}

export function render() {
  for (const event of watch()) event.links.forEach((id, i) => outbox.push([id, i * PACKET_GAP_MS]));
  const [display, faint] = headline();
  const head = pageHead(display, faint, lensSeg(LENSES, lens));
  if (lens === "devices") return `${head}<div class="sd-topo-scroll">${devicesHtml(pick, { nowOf: NOW_OF, cellsOf })}</div>`;
  const on = lit();
  return `${head}
  <div class="sd-topo-scroll">
    <div class="sd-topo" data-lens="${lens}" data-dense data-trunk>
      <svg class="sd-topo-cables" data-drawn aria-hidden="true"></svg>
      ${ROWS.map((row) => rowHtml(row.map((it) => item(it, on)).join(""), null, lanesUnder(idsIn(row), LINKS))).join("")}
    </div>
    <div class="sd-topo-strip">${cableKey()}</div>
  </div>`;
}

const cableList = () => {
  if (lens === "devices") return deviceCables(pick);
  const on = lit();
  return LINKS.map((l) => ({
    id: l.id, from: l.from, to: l.to, side: l.side, back: l.back, arrow: l.arrow, bus: l.bus,
    kind: l.back ? "return" : l.kind ?? "hop",
    state: l.back && urgentFrom(l.source) ? "fault" : waits(l) ? "down" : "up",
    on: on?.links.has(l.id) || null,
    off: (on && !on.links.has(l.id)) || null,
    flow: lens === "volume" && l.daily ? (l.arrow === "start" ? -1 : 1) : 0,
    weight: lens === "volume" ? Math.min(l.back ? 3 : 7, 1 + Math.log10(l.daily + 1) * 2) : l.back ? 1.5 : l.kind === "note" ? 1.25 : 2,
    label: l.side ? sayOf(l) : "",
  }));
};

const board = boardOf({
  setLens: (id) => {
    if ((id === "devices") !== (lens === "devices")) pick = null;
    lens = id;
  },
  togglePick: (key) => { pick = pick === key ? null : key; },
  links: cableList,
});

export function wire(root) {
  board.wire(root);
  const el = root.querySelector(".sd-topo");
  for (const [id, delay] of outbox.splice(0)) sendPacket(el, id, { delay, back: linkOf(id)?.arrow === "start" });
}
export const { leave } = board;
