// The continuous flow of the Control plane example: every system a change passes through from an ask to the
// real app, and every way a failure comes back as a flag. Live numbers come from data.js; this is the wiring.

/**
 * Where a part of the flow runs. `machines` are its ids in MACHINES, `spots` the places an agent can be on it
 * and `jobs` the names a job uses for it. `ports` are what leaves it: [name, where it goes].
 */
export const PLACES = [
  { id: "kestrel", name: "kestrel", tag: "workstation", icon: "desktop", machines: ["kestrel"], spots: ["kestrel"], jobs: ["kestrel"], ports: [["ship", "heron"], ["AI", "finch"]] },
  { id: "wren", name: "wren", tag: "laptop", icon: "desktop", machines: ["wren"], spots: ["wren", "simulators"], jobs: ["wren"], ports: [["ship", "heron"], ["AI", "finch"]] },
  { id: "outside", name: "Outside", tag: "rented", icon: "globe", machines: [], spots: ["lumen", "pods", "cloud"], jobs: ["Nimbus pods", "Stackyard servers"], ports: [["ship", "heron"]] },
  { id: "heron", name: "heron", tag: "builder", icon: "terminal", machines: ["heron"], spots: ["heron", "emulators"], jobs: ["heron"], ports: [["edge", "kestrel"], ["ios", "wren"], ["relay", "Outside"], ["release", "Outside"]] },
  { id: "finch", name: "finch", tag: "hub", icon: "home", machines: ["finch"], spots: [], jobs: [], ports: [["Lumen", "Outside"]] },
  { id: "embers", name: "Embers", tag: "local AI", icon: "sparkle", machines: ["ember-1", "ember-2"], spots: ["embers"], jobs: [], ports: [] },
];
/** The Devices lens: every device at once, in two rows, and the hops between them. */
export const DEVICE_ROWS = [["kestrel", "wren", "outside"], ["heron", "finch", "embers"]];
export const DEVICE_LINKS = [
  ...["kestrel", "wren", "outside"].map((id) => ({ id: `${id}-ships`, from: `${id}:ship`, to: "heron", bus: true, say: "ships to the lander" })),
  ...["kestrel", "wren"].map((id) => ({ id: `${id}-ai`, from: `${id}:AI`, to: "finch", bus: true, say: "every model request" })),
  { id: "heron-ai", from: "heron", to: "finch", side: true, arrow: "end", say: "AI" },
  { id: "finch-embers", from: "finch", to: "embers", side: true, arrow: "end", say: "sealed code" },
  { id: "heron-relay", from: "heron:relay", to: "outside", back: true, say: "the relay ring" },
  { id: "heron-release", from: "heron:release", to: "outside", back: true, say: "the release ring" },
  { id: "finch-lumen", from: "finch:Lumen", to: "outside", back: true, say: "the Lumen accounts" },
];

/**
 * kind sets a node's width. `on` lists where it runs, `what` is the one thing to know about it and `page` the
 * page that shows it in full. `ports` are the sockets on its bottom edge: a step, a gate, a ring or a kind of run.
 */
export const NODES = [
  { id: "you", name: "You", kind: "source", icon: "person", role: "the owner", on: ["kestrel", "wren"], what: "You ask in a chat, or file an issue and walk away. Nothing in the flow waits for an approval.", ports: ["chat"] },
  { id: "flags", kind: "queue", icon: "flag", role: "the work list", on: ["finch"], what: "Everything wrong or wanted is one record here: what, who raised it, how urgent and the evidence.", page: ["#flags", "Flags page"], ports: ["urgent", "normal", "low"] },
  { id: "engine", kind: "engine", icon: "bolt", role: "starts runs", on: ["heron"], what: "Claims a flag and starts a run for it in a fresh worktree of main. An urgent flag runs at once, the rest in the next window.", page: ["#flags", "Run windows"] },
  { id: "agents", kind: "agents", icon: "terminal", role: "one chat a run", on: ["kestrel", "heron", "wren", "outside"], what: "A run is one chat in a worktree of its own. It builds, checks on the real app and ends in ship. It opens no pull request.", page: ["#work", "Work page"], ports: ["chat", "workflow", "flag run", "fixer", "finding"] },
  { id: "roster", kind: "tool", icon: "book", on: ["finch", "kestrel", "heron", "wren"], what: "The rules, skills and tools every agent gets. roster sync writes them to each machine, and roster secrets keeps the keys on finch." },
  { id: "secrets", kind: "tool", icon: "key", on: ["finch"], what: "roster secrets keeps every key on finch and hands one to a run that needs it. No key lives in a repo or a chat." },
  { id: "baton", kind: "tool", icon: "history", on: ["finch", "kestrel", "heron", "wren"], what: "Records every agent turn as a commit and keeps a chat in step between machines, so a run can move to another one." },
  { id: "ws", kind: "tool", icon: "container", on: ["heron", "kestrel", "wren"], what: "The ledger of worktrees. It opens one for a run and retires it 6 hours after the run ends." },
  { id: "fleet slot", kind: "tool", icon: "timer", on: ["heron", "kestrel", "wren"], what: "One queue for heavy jobs on each machine. fleet quiet pauses it while something is measured.", page: ["#runners", "Runners page"] },
  { id: "AI proxy", kind: "tool", icon: "sparkle", on: ["finch", "embers", "outside"], what: "One address for every model: the Lumen accounts pooled, and the Embers for code that may not leave.", page: ["#accounts", "Accounts page"] },
  { id: "ship", kind: "pipe", icon: "send", role: "no pull request", on: ["kestrel", "heron", "wren"], what: "One command lands a change. It checks the commit where the agent works, then hands it to the lander.", ports: ["note", "comments", "tests", "deps", "scope", "preflight", "rebase", "judge", "doors", "gates", "queue", "push"] },
  { id: "judge", kind: "side", icon: "shield-check", role: "can hold a ship", on: ["outside"], what: "The only thing that can hold a ship. It reads the change against the ask, and a hold is a card in #holds." },
  { id: "lander", kind: "pipe", icon: "download", role: "batches", on: ["heron"], what: "Gates a batch of up to 5 changes once and pushes it to main. A conflict starts a resolver run, a failed gate a fixer run.", page: ["#work", "Landing, on Work"], ports: ["fmt", "clippy", "build", "e2e", "land"] },
  { id: "main", kind: "side", icon: "bookmark", role: "the git host", on: ["outside"], what: "Landed. Every commit here passed its gates, and the flow engine hears of it at once.", page: ["#repos", "Repos page"] },
  { id: "rings", kind: "pipe", icon: "forward", role: "flow engine", on: ["heron"], what: "Runs each ring a flow names: its steps, its checks and its rollback. A ring can wait for another ring, a time of day or a promote.", ports: ["lab", "edge", "relay", "release", "ios", "nightly", "weekly", "diff"] },
  { id: "lab", kind: "lab", icon: "beaker", role: "bots and e2e", on: ["heron", "outside"], what: "The new build, exercised at once. Eight bots run every message action and a call, and e2e drives the real apps.", page: ["#scorecard", "Scorecard page"], ports: ["bots", "desktop", "android", "ios"] },
  { id: "edge", kind: "target", icon: "desktop", role: "on kestrel", on: ["kestrel"], what: "Builds for Windows and Android on kestrel and installs them there. relay and release wait for it." },
  { id: "relay", kind: "target", icon: "building", role: "production", on: ["outside"], what: "The rented server every call goes through. It takes a build only after edge passed." },
  { id: "release", kind: "target", icon: "publish", role: "on Courier", on: ["outside"], what: "Publishes the day's build for download at 15:30. No machine installs it by itself." },
  { id: "ios", kind: "target", icon: "phone", role: "on wren", on: ["wren"], what: "Builds and tests the iOS app. wren is the only machine that can." },
  { id: "aerie", name: "Aerie", kind: "watch", icon: "view", role: "watches all of it", on: ["finch", "kestrel", "heron", "wren"], what: "aerie-agent on every machine reports to the watch on finch. An alert, a new log fingerprint or a disk over its cap becomes a flag.", ports: ["alerts", "logs", "storage"] },
  { id: "shipbot", kind: "feed", icon: "megaphone", role: "posts to parley", on: ["heron"], what: "Posts every ship note and every door to #landings, a blocked run or an alert to #alerts, and a held ship to #holds." },
];

export const TOOLS = { zone: "tools", title: "Every run uses", meta: "from roster, on every machine", nodes: ["roster", "secrets", "baton", "ws", "fleet slot", "AI proxy"] };
/** Each row of the board, top to bottom. "pick" is where the feed sits, and the card of what is pressed. */
export const ROWS = [
  ["pick", "you", "flags"],
  [TOOLS, "agents", "engine"],
  ["ship", "judge"],
  ["lander", "main", "rings"],
  ["lab", "edge", "relay", "release", "ios"],
  ["aerie", "shipbot"],
];

/**
 * What each port stands for: [what it checks or does, how long it takes, how many it stopped or ran today].
 * A step of ship stops a commit; a ring counts its runs.
 */
export const PORTS = {
  you: { chat: ["An ask, in your own words. The agent restates it and starts.", "the same minute", 22] },
  flags: {
    urgent: ["Runs at once, whatever the hour.", "at once", 46],
    normal: ["Runs in the next window. One the owner filed runs at once.", "the next window", 118],
    low: ["Runs in the next window, after the normal ones.", "after normal", 40],
  },
  agents: {
    chat: ["A run the owner started in a chat.", "", 22],
    workflow: ["One ask fanned out to many agents.", "", 61],
    "flag run": ["A run the engine started for a flag.", "", 31],
    fixer: ["A run the engine started for a failed landing or a red ring.", "", 39],
    finding: ["Something an agent found that is out of scope for its task. It files a flag and keeps to the task.", "at once", 9],
  },
  ship: {
    note: ["The newest commit message has to be the ship note: Asked, What changes, Unchanged on purpose, Expect and Verification.", "0.1 s", 7],
    comments: ["No comment that a name or a type can carry.", "0.4 s", 3],
    tests: ["No unit, component or feature test. End-to-end tests only, against the real app.", "0.3 s", 1],
    deps: ["Every dependency the change adds or moves.", "1.2 s", 0],
    scope: ["A change to every machine's setup needs the owner's word first.", "0.1 s", 2],
    preflight: ["Is the tree clean, is the flow known, is a ring red.", "0.5 s", 4],
    rebase: ["Fetch main and rebase onto it.", "0.9 s", 2],
    judge: ["The judge reads the change against the ask. It alone can hold a ship.", "11 s", 1],
    doors: ["Changes a revert cannot undo. A door never holds a ship; the note in #landings names each one.", "0.2 s", 0],
    gates: ["The flow's own checks, in four lanes side by side. With a lander the cheap ones run here and the rest once a batch.", "6 s", 5],
    queue: ["One ship at a time for each repo.", "2 s", 0],
    push: ["Hand the commit to the lander and post the ship note to #landings.", "0.6 s", 0],
  },
  lander: {
    fmt: ["Formatting, for the whole batch at once.", "9 s", 2],
    clippy: ["Lints, for the whole batch at once.", "1 min 50 s", 4],
    build: ["A full build of the batch on top of main.", "4 min 10 s", 9],
    e2e: ["End-to-end tests against the built app.", "5 min 20 s", 6],
    land: ["Push the batch to main.", "3 s", 0],
  },
  rings: {
    lab: ["A Nimbus pod first, then heron with the queue paused. Bots and e2e on the new build.", "3 min 40 s", 132],
    edge: ["Windows and Android builds on kestrel.", "9 min", 132],
    relay: ["Production. Needs edge, and takes a promote.", "after edge", 6],
    release: ["Publishes to Courier. Needs edge, and runs at 15:30.", "at 15:30", 1],
    ios: ["iOS build and tests on wren.", "12 min", 14],
    nightly: ["load, drift and audit, each once a night.", "nightly", 3],
    weekly: ["upgrades: what is out of date among the dependencies.", "weekly", 0],
    diff: ["inkwell's visual diff of every page at three widths.", "6 min", 12],
  },
  lab: {
    bots: ["Eight bots, started together: all 28 message actions, then a call on every audio profile.", "7.6 s", 132],
    desktop: ["The desktop app, driven end to end.", "2 min 10 s", 132],
    android: ["The Android app on an emulator on heron.", "5 min 20 s", 132],
    ios: ["The iOS app on wren's simulator.", "waits for wren", 14],
  },
  aerie: {
    alerts: ["A machine over a limit, or one that stopped reporting.", "2 s", 19],
    logs: ["A log line no build has written before.", "2 s", 13],
    storage: ["A folder over its cap, or files where none belong.", "hourly", 4],
  },
};

/**
 * Every cable. `say` is what moves on it, `takes` how long the hop takes and `daily` how many a day.
 * A link from a port leaves from under it. `side` runs level to the neighbour on its right and `arrow` says
 * which way it points; `back` returns to flags up the trunk, and `source` is the kind of flag it raises.
 * `waits` names what holds it: the next run window, or wren. Links with `bus` share one lane into `to`.
 */
export const LINKS = [
  { id: "you-flags", from: "you", to: "flags", side: true, arrow: "end", say: "an issue", takes: "at once", daily: 100, source: "issue" },
  { id: "you-agents", from: "you:chat", to: "agents", say: "an ask", takes: "the same minute", daily: 22 },
  { id: "flags-urgent", from: "flags:urgent", to: "engine", say: "a flag", takes: "at once", daily: 46 },
  { id: "flags-normal", from: "flags:normal", to: "engine", say: "a flag", takes: "the next window", daily: 118, waits: "window" },
  { id: "flags-low", from: "flags:low", to: "engine", say: "a flag", takes: "after normal", daily: 40, waits: "window" },
  { id: "tools-agents", from: "tools", to: "agents", side: true, say: "", takes: "", daily: 153 },
  { id: "engine-agents", from: "agents", to: "engine", side: true, arrow: "start", say: "a run", takes: "8 s", daily: 131 },
  { id: "run-chat", from: "agents:chat", to: "ship", say: "a commit", takes: "", daily: 22 },
  { id: "run-workflow", from: "agents:workflow", to: "ship", say: "a commit", takes: "", daily: 61 },
  { id: "run-flag", from: "agents:flag run", to: "ship", say: "a commit", takes: "", daily: 31 },
  { id: "run-fixer", from: "agents:fixer", to: "ship", say: "a commit", takes: "", daily: 39 },
  { id: "agents-flags", from: "agents:finding", to: "flags", back: true, say: "an agent finding", takes: "at once", daily: 9, source: "agent" },
  { id: "ship-judge", from: "ship", to: "judge", side: true, arrow: "end", say: "asks", takes: "11 s", daily: 153 },
  { id: "ship-lander", from: "ship:push", to: "lander", say: "passed its checks", takes: "23 s in ship", daily: 153 },
  { id: "lander-main", from: "lander", to: "main", side: true, arrow: "end", say: "pushes", takes: "14 min", daily: 132 },
  { id: "lander-flags", from: "lander:build", to: "flags", back: true, say: "a failed ship", takes: "at once", daily: 21, source: "ship" },
  { id: "main-rings", from: "main", to: "rings", side: true, arrow: "end", say: "each commit", takes: "at once", daily: 132 },
  { id: "rings-lab", from: "rings:lab", to: "lab", say: "installs", takes: "3 min 40 s", daily: 132 },
  { id: "rings-edge", from: "rings:edge", to: "edge", say: "installs", takes: "9 min", daily: 132 },
  { id: "rings-relay", from: "rings:relay", to: "relay", say: "after edge", takes: "after edge", daily: 6 },
  { id: "rings-release", from: "rings:release", to: "release", say: "after edge", takes: "at 15:30", daily: 1 },
  { id: "rings-ios", from: "rings:ios", to: "ios", say: "waits", takes: "12 min", daily: 14, waits: "wren" },
  { id: "rings-flags", from: "rings:diff", to: "flags", back: true, say: "a failed ring", takes: "at once", daily: 41, source: "ring" },
  { id: "lab-flags", from: "lab:bots", to: "flags", back: true, say: "a lab bot failure", takes: "2 s", daily: 5, source: "bot" },
  ...["lab", "edge", "relay", "release", "ios"].map((id) => ({ id: `${id}-aerie`, from: id, to: "aerie", kind: "note", bus: true, say: "every machine reports", takes: "every 10 s", daily: 0 })),
  { id: "aerie-alerts", from: "aerie:alerts", to: "flags", back: true, say: "an Aerie alert", takes: "2 s", daily: 19, source: "alert" },
  { id: "aerie-logs", from: "aerie:logs", to: "flags", back: true, say: "a log fingerprint", takes: "2 s", daily: 13, source: "log" },
  { id: "aerie-storage", from: "aerie:storage", to: "flags", back: true, say: "a storage flag", takes: "within the hour", daily: 4, source: "storage" },
  { id: "aerie-shipbot", from: "aerie", to: "shipbot", side: true, arrow: "end", say: "posts", takes: "2 s", daily: 23 },
];

export const nodeOf = (id) => NODES.find((n) => n.id === id);
export const placeOf = (id) => PLACES.find((p) => p.id === id);
export const linkOf = (id) => LINKS.find((l) => l.id === id);
export const endOf = (ref) => ref.split(":")[0];
/** The nodes an end of a link names: itself, or every node of the zone. */
export const nodesAt = (id) => (id === TOOLS.zone ? TOOLS.nodes : [id]);
/** Which way a link flows: [where it starts, where it arrives]. */
export const flowOf = (link) => (link.arrow === "start" ? [link.to, endOf(link.from)] : [endOf(link.from), link.to]);

/** Every forward link a change passed through to reach `id`. */
export function upstream(id, seen = new Set()) {
  for (const link of LINKS) {
    if (link.back || link.kind === "note" || seen.has(link)) continue;
    const [from, to] = flowOf(link);
    if (!nodesAt(to).includes(id)) continue;
    seen.add(link);
    for (const node of nodesAt(from)) upstream(node, seen);
  }
  return [...seen];
}
