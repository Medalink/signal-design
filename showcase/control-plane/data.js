// Sample fleet for the Control plane example. Hours are clock hours on one axis: 20.5 is 20:30 today, 26 is 02:00 tomorrow.

export let NOW = 20.5;
/** The live clock moves the sample day forward; every reader of NOW sees the new time. */
export const advance = (hours) => { NOW += hours; };
export const DAY_START = 8;
export const DAY_END = 32;

export const MODES = [
  { id: "open", text: "Takes all the work it can hold" },
  { id: "yield", text: "Gives way: one job at a time on what its owner or its limits leave free" },
  { id: "rest", text: "Takes no work and rests" },
];
/** What a runner can do. A runner carries several; a job asks for the ones it needs. */
export const TAG_TEXT = {
  builder: "Takes build, check and test jobs",
  windows: "Takes jobs that need Windows",
  macos: "Takes jobs that need macOS",
  ios: "Takes iOS builds and tests",
  gpu: "Takes jobs that need a GPU",
  engine: "Turns flags into agent runs. It waits for events and runs no timers",
  lander: "Checks submitted changes and lands them",
  bots: "Runs the Parley bots for one pass when a Parley build lands",
  emulators: "Holds the Android emulators",
  simulators: "Holds the iOS simulators",
  phone: "Has the owner's phone plugged in",
  "local-ai": "Runs AI models at home",
  hub: "Serves Aerie",
  proxy: "Serves the AI proxy",
  gateway: "Serves the device gateway",
};
export const TAGS = Object.keys(TAG_TEXT);
const JOB_TAGS = ["builder", "windows", "macos", "ios"];
export const takesJobs = (m) => m.tags.some((t) => JOB_TAGS.includes(t));
/** The tags a job asks for, from what it needs. */
export const asks = (job) => [job.needs?.OS === "macOS" ? "macos" : job.needs?.OS === "Windows" ? "windows" : "builder", job.needs?.GPU ? "gpu" : null, job.needs?.Device ? "emulators" : null].filter(Boolean);

export const MACHINES = [
  {
    id: "kestrel", tags: ["builder", "windows", "gpu", "phone"], profile: { OS: "Windows 11", CPU: "24 threads", Memory: "64 GB", GPU: "1 GPU, 24 GB", Network: "Wired", Power: "Mains" },
    mode: "yield", modeBy: "governor", modeWhy: "The owner started a render", modeSince: "19:42", owner: "Rendering",
    slots: [1, 1], queued: 0, cpu: 47, mem: 55, temp: 68, tempLimit: 90, tone: null, fault: null,
    limits: [["Threads for jobs", "8 of 24"], ["Memory for jobs", "16 of 64 GB"], ["GPU", "Held for the owner"], ["Slots", "1"]],
    day: [[8, 12.5, "driving", "open, 3 slots"], [12.5, 13.5, "completed", "resting"], [13.5, 19.7, "driving", "open, 3 slots"], [19.7, NOW, "driving", "yield, 1 slot"], [21, 21.75, "planned", "max for the parley release build"]],
    disk: { name: "D:", used: 61, free: "780 GB", worktrees: 164, cache: "36 GB" },
  },
  {
    id: "heron", tags: ["builder", "engine", "lander", "bots", "emulators"], profile: { OS: "Linux", CPU: "24 threads", Memory: "48 GB", GPU: "None", Network: "Wired", Power: "Mains" },
    mode: "open", modeBy: "owner", modeWhy: "Pinned for the code freeze", modeSince: "17:05", owner: null,
    slots: [3, 3], queued: 4, cpu: 91, mem: 72, temp: 93, tempLimit: 95, tone: "warning", fault: "CPU at 93°C of a 95°C limit",
    limits: [["Threads for jobs", "24 of 24"], ["Memory for jobs", "40 of 48 GB"], ["Slots", "3"], ["Temperature", "Drops to yield at 95°C"]],
    day: [[8, 9.5, "completed", "resting"], [9.5, 18.2, "driving", "open, 3 slots"], [18.2, NOW, "conflict", "open, CPU 93°C of 95°C"], [21, 21.75, "planned", "max for the parley release build"]],
    disk: { name: "/srv", used: 81, free: "172 GB", worktrees: 48, cache: "33 GB", outputs: 86 },
  },
  {
    id: "wren", tags: ["macos", "ios", "simulators"], profile: { OS: "macOS", CPU: "8 cores", Memory: "16 GB", GPU: "Integrated", Network: "Wi-Fi", Power: "Battery, 41%" },
    mode: "rest", modeBy: "governor", modeWhy: "On battery at 41%", modeSince: "19:58", owner: null, resting: true,
    slots: [0, 0], queued: 1, cpu: 3, mem: 41, temp: 38, tempLimit: 100, tone: null, fault: null,
    limits: [["Jobs", "macOS and iOS only, none on battery"], ["Returns to", "yield on mains"]],
    day: [[8, 11, "completed", "resting"], [11, 14.2, "driving", "yield, iOS builds one at a time"], [14.2, NOW, "completed", "rest, on battery since 19:58"]],
    disk: { name: "Macintosh HD", used: 74, free: "132 GB", worktrees: 7, cache: "29 GB" },
  },
  {
    id: "finch", tags: ["hub", "proxy", "gateway"], profile: { OS: "Linux", CPU: "4 cores", Memory: "8 GB", GPU: "None", Network: "Wired", Power: "Mains" },
    mode: "rest", modeBy: "policy", modeWhy: "It carries no tag a job asks for", modeSince: "always", owner: null,
    slots: [0, 0], queued: 0, cpu: 35, mem: 57, temp: 81, tempLimit: 80, tone: "danger", fault: "Running hot: 81°C under build load, throttled",
    serves: ["AI proxy", "Aerie", "Courier", "Device gateway"],
    limits: [["Jobs", "None"], ["Services", "4 running"]],
    day: [[8, 15, "driving", "serving, takes no jobs"], [15, NOW, "conflict", "throttled at 81°C under build load"]],
    disk: { name: "NVMe", used: 27, free: "187 GB", worktrees: 0, cache: "0 GB" },
  },
  {
    id: "ember-1", tags: ["local-ai"], profile: { OS: "Linux", CPU: "12 cores", Memory: "64 GB unified", GPU: "Built in", Network: "Wired", Power: "Mains" },
    mode: "open", modeBy: "policy", modeWhy: "Runs AI models only", modeSince: "always", owner: null,
    slots: [1, 2], queued: 0, cpu: 14, mem: 62, temp: 61, tempLimit: 95, gpu: 41, tone: "pending", fault: "A probe every 2 minutes keeps it awake",
    limits: [["Model slots", "2"], ["Egress", "Through the gate only"]],
    day: [[8, NOW, "driving", "open, a probe every 2 minutes"], [25, 31, "proposed", "rest 01:00 to 07:00"]],
    disk: { name: "NVMe", used: 46, free: "1.1 TB", worktrees: 0, cache: "0 GB" },
  },
  {
    id: "ember-2", tags: ["local-ai"], profile: { OS: "Linux", CPU: "12 cores", Memory: "64 GB unified", GPU: "Built in", Network: "Wired", Power: "Mains" },
    mode: "open", modeBy: "policy", modeWhy: "Runs AI models only", modeSince: "always", owner: null,
    slots: [1, 2], queued: 0, cpu: 13, mem: 59, temp: 59, tempLimit: 95, gpu: 38, tone: "pending", fault: "A probe every 2 minutes keeps it awake",
    limits: [["Model slots", "2"], ["Egress", "Through the gate only"]],
    day: [[8, NOW, "driving", "open, a probe every 2 minutes"], [25, 31, "proposed", "rest 01:00 to 07:00"]],
    disk: { name: "NVMe", used: 41, free: "1.2 TB", worktrees: 0, cache: "0 GB" },
  },
];

export const NAS = { id: "Vault", model: "8-bay NAS", free: "9.4 TB", used: 37, link: "2.5 Gbit", backup: "Sealed backup at 01:30, restore drill passed 4 days ago" };

export const REPOS = [
  { id: "parley", cls: "private", ai: "any", names: ["Nimbus"] },
  { id: "marlin", cls: "private", ai: "any" },
  { id: "gauge", cls: "private", ai: "any" },
  { id: "aerie", cls: "private", ai: "any" },
  { id: "depot", cls: "private", ai: "any" },
  { id: "cellar", cls: "sealed", ai: "local" },
  { id: "inkwell", cls: "public", ai: "any" },
  { id: "courier", cls: "public", ai: "any" },
];
export const PUBLIC_REPO_COUNT = 23;
/** Where code may go: home, an outside service the repo names, any other outside service. */
export const RULES = {
  destinations: { home: "Home", named: "Outside services the repo names", other: "Any outside service" },
  rows: [
    { cls: "public", home: "Source", named: "Source", other: "Source" },
    { cls: "private", home: "Source", named: "Source", other: "Nothing" },
    { cls: "sealed", home: "Source", named: "Nothing", other: "Nothing" },
  ],
};
export const LEFT_NETWORK = [
  { at: "20:21", repo: "inkwell", what: "Source", to: "Nimbus pods", size: "31 MB", job: "inkwell · diff" },
  { at: "20:17", repo: "courier", what: "Source", to: "Nimbus pods", size: "4 MB", job: "courier · lint" },
  { at: "19:02", repo: "parley", what: "Source", to: "Nimbus pods", size: "164 MB", job: "parley · clippy" },
  { at: "16:40", repo: "inkwell", what: "Source", to: "Lumen cloud", size: "31 MB", job: "inkwell · issue run" },
  { at: "01:30", repo: "cellar", what: "Encrypted backup", to: "Vault (home)", size: "2.2 GB", job: "sealed backup", home: true },
];

/** `state`: queued jobs wait, running jobs hold a slot. `at` is [committed, queued, started, ends] in clock hours. */
export const JOBS = [
  { id: "j1", repo: "parley", name: "ios build", state: "queued", needs: { OS: "macOS", Arch: "arm64", CPU: "4 cores", Memory: "6 GB" }, place: "wren", waits: "wren", reason: "wren is the only runner with the macos tag, and it rests on battery", at: [19.6, 19.7, null, null] },
  { id: "j2", repo: "parley", name: "stream bench", state: "queued", needs: { OS: "Windows", CPU: "16 threads", GPU: "Discrete", Memory: "24 GB" }, place: "kestrel", waits: "kestrel", reason: "kestrel yields to the owner's render, which holds the GPU; fits a max lease", at: [19.9, 20.0, null, null], max: true },
  { id: "j3", repo: "gauge", name: "clippy", state: "queued", needs: { OS: "Linux", CPU: "8 threads", Memory: "6 GB" }, place: "heron", reason: "next free slot in about 2 min, warm cache, wired not needed", at: [20.3, 20.35, 20.55, 20.7] },
  { id: "j4", repo: "marlin", name: "e2e android", state: "queued", needs: { OS: "Linux", Device: "Android emulator", Memory: "8 GB" }, place: "heron", waits: "emulators", reason: "4 of 4 emulators are leased", at: [20.1, 20.15, null, null] },
  { id: "j5", repo: "cellar", name: "build", state: "queued", needs: { OS: "Linux", CPU: "16 threads", Memory: "12 GB" }, place: "heron", reason: "sealed code runs on owned machines only; after gauge · clippy", at: [20.2, 20.25, 20.7, 21.0] },
  { id: "j6", repo: "lander", name: "batch 412 gates", state: "running", needs: { OS: "Linux", CPU: "12 threads", Memory: "10 GB" }, place: "heron", reason: "the lander runs on heron", at: [19.9, 20.1, 20.2, 20.6], value: 60 },
  { id: "j7", repo: "parley", name: "e2e android", state: "running", needs: { OS: "Linux", Device: "Android emulator", Memory: "8 GB" }, place: "heron", reason: "emulators live on heron, lease 2 of 4", at: [19.8, 19.85, 20.05, 20.8], value: 35 },
  { id: "j8", repo: "marlin", name: "clippy", state: "running", needs: { OS: "Linux", CPU: "8 threads", Memory: "6 GB" }, place: "heron", reason: "free slot, warm cache, wired not needed", at: [20.0, 20.05, 20.1, 20.55], value: 80 },
  { id: "j9", repo: "aerie", name: "check", state: "running", needs: { OS: "Any", CPU: "8 threads", Memory: "6 GB" }, place: "kestrel", reason: "yield mode leaves 12 idle threads for background work", at: [20.15, 20.2, 20.25, 20.65], value: 45 },
  { id: "j10", repo: "inkwell", name: "diff", state: "running", needs: { OS: "Linux", CPU: "4 threads", Memory: "8 GB" }, place: "Nimbus pods", reason: "public code, owned slots are full, 188 pod-hours left", at: [20.2, 20.3, 20.35, 20.9], value: 20 },
  { id: "j11", repo: "courier", name: "lint", state: "running", needs: { OS: "Linux", CPU: "2 threads", Memory: "2 GB" }, place: "Nimbus pods", reason: "public code, owned slots are full", at: [20.1, 20.25, 20.28, 20.6], value: 70 },
];
export let QUEUE_TOTAL = 11;
export const setQueueTotal = (n) => { QUEUE_TOTAL = n; };

/** What the status bar draws: queue depth every 10 minutes for the last 2 hours, and how the fleet's last 24 hours were spent. */
export const PULSE = {
  queue: [4, 6, 5, 9, 14, 12, 8, 7, 10, 13, 12, 11],
  wait: "3.2 min",
  longest: "parley ios build, 54 min",
  share: { working: 52, resting: 31, held: 17 },
  longestRest: "01:10 to 05:40",
  freshness: "Sample data, Wed 9 Dec",
  away: { since: "18:40", landed: 23, failed: 4, fixed: 4 },
};

export const LANDING = {
  commits: [
    { repo: "parley", count: 3, agents: ["chat:b28e", "chat:19fa", "pod:204"], note: "2 have the same resulting tree" },
    { repo: "depot", count: 2, agents: ["chat:5d19"], note: null },
    { repo: "aerie", count: 1, agents: ["chat:c3f0"], note: null },
  ],
  batches: [
    { id: "412", repos: "parley, depot", commits: 5, state: "running", machine: "heron", gates: [["fmt", "done"], ["clippy", "done"], ["build", "done"], ["e2e", "running"], ["land", null]], at: [20.2, 20.6] },
    { id: "411", repos: "parley", commits: 4, state: "failed", machine: "heron", gates: [["fmt", "done"], ["clippy", "done"], ["build", "failed"], ["e2e", null], ["land", null]], at: [19.4, 19.75], fixer: { agent: "fixer:31", state: "running", note: "Merging two edits of strings.json", at: [19.8, 20.7] } },
  ],
  duplicates: [
    { kind: "Same resulting tree", items: ["parley 7be03d1 by chat:b28e", "parley 9d02e71 by pod:204"], kept: "7be03d1" },
    { kind: "Same ask", items: ["depot: rename clean-up flag, chat:5d19", "depot: rename clean-up flag, issue run 2874"], kept: "chat:5d19" },
    { kind: "Same failure", items: ["batch 411 build", "batch 409 build", "batch 406 build"], kept: "fixer:31" },
  ],
  overlap: {
    repo: "parley", worktrees: 9, overlapping: 7,
    files: [["strings.json", 5], ["StageView.tsx", 4], ["dock.css", 2]],
    agents: [
      { id: "chat:b28e", blocks: [[17.2, 18.6, "driving", "StageView.tsx"], [19.1, NOW, "conflict", "StageView.tsx, strings.json"]] },
      { id: "chat:19fa", blocks: [[18.0, 19.4, "driving", "strings.json"], [19.4, NOW, "conflict", "StageView.tsx, strings.json"]] },
      { id: "pod:204", blocks: [[18.8, NOW, "conflict", "StageView.tsx"]] },
      { id: "chat:60d7", blocks: [[16.5, 17.8, "completed", "dock.css"], [19.6, NOW, "conflict", "strings.json, dock.css"]] },
      { id: "fixer:31", blocks: [[19.8, NOW, "conflict", "strings.json"]] },
    ],
  },
  landed: { total: 132, failed: 21, median: "14 min", fixers: 39, issues: 84 },
};

export const LANES = [
  { id: "home", kind: "owned", name: "Home machines", cap: "6 machines, 10 slots", used: "6 of 10 slots", pct: 60, spend: "Power only", pass: [118, 131], retired: false, takes: "Source of every class" },
  { id: "pods", kind: "rented", service: "Nimbus", name: "Nimbus pods", cap: "600 pod-hours a month", used: "412 of 600 pod-hours", pct: 69, spend: "$124 of $180", pass: [71, 230], retired: false, takes: "Public repos, and parley, which names Nimbus", tone: "warning", note: "71 passes in 230 runs over 7 days" },
  { id: "servers", kind: "rented", service: "Stackyard", name: "Stackyard servers", cap: "$40 a month", used: "$3.10 of $40", pct: 8, spend: "$3.10 of $40", pass: [52, 57], retired: false, takes: "Public repos" },
  { id: "lumen-cloud", kind: "hosted", service: "Lumen", name: "Lumen cloud sessions", cap: "Comes with 4 Studio plans", used: "7 sessions today", pct: 30, spend: "In the plans", pass: [18, 23], retired: false, takes: "Public repos" },
  { id: "lumen-api", kind: "hosted", name: "Lumen API credits", cap: "$400 across 4 accounts", used: "$168 of $400", pct: 42, spend: "In the plans", pass: [39, 45], retired: false, takes: "Public repos" },
  { id: "trial", kind: "hosted", name: "Trial credits", cap: "$200", used: "$0 of $200", pct: 0, spend: "Credits", pass: [0, 0], retired: true, takes: "Public repos" },
  { id: "emulators", kind: "device", name: "Android emulators", cap: "4 on heron", used: "4 of 4 leased", pct: 100, spend: "Power only", pass: [31, 38], retired: false, takes: "Source of every class", tone: "pending" },
  { id: "simulators", kind: "device", name: "iOS simulators", cap: "2 on wren", used: "0 of 2 leased", pct: 0, spend: "Power only", pass: [12, 14], retired: false, takes: "Source of every class" },
  { id: "handset", kind: "device", name: "Test phone", cap: "The owner's phone", used: "Plugged into kestrel", pct: 0, spend: "None", pass: [0, 0], retired: false, takes: "Armed by the owner for a set time", tone: "pending", asks: true },
];
export const LEASES = [
  { device: "emulator 1", by: "parley · e2e android", since: "20:03", until: "20:48" },
  { device: "emulator 2", by: "marlin · smoke", since: "19:51", until: "20:36" },
  { device: "emulator 3", by: "chat:19fa", since: "19:12", until: "21:12" },
  { device: "emulator 4", by: "pod:204", since: "20:20", until: "21:05" },
];

export const ACCOUNTS = [
  { id: "lumen-1", tier: "Studio", five: 100, week: 68, resets: "21:10", requests: 7284, budget: "25% of the pool", tone: "warning" },
  { id: "lumen-2", tier: "Studio", five: 100, week: 59, resets: "22:40", requests: 6630, budget: "25% of the pool", tone: "warning" },
  { id: "lumen-3", tier: "Studio", five: 34, week: 47, resets: "23:05", requests: 4410, budget: "25% of the pool" },
  { id: "lumen-4", tier: "Studio", five: 18, week: 26, resets: "00:15", requests: 3136, budget: "25% of the pool" },
];
export const PROXY = { requests: "21,460", busyMinutes: "1,402 of 1,440", local: "2 Embers, 3 models" };

export const SCORE = [
  { id: "exercise", name: "Landed to exercised", value: "5.5", unit: "min", delta: "−134 min", good: true, weeks: [140, 140, 140, 140, 140, 95, 24, 5.5] },
  { id: "fix", name: "Flag to fix landed", value: "38", unit: "min", delta: "−6 min", good: true, weeks: [140, 122, 96, 81, 70, 55, 44, 38] },
  { id: "land", name: "Commit to landed", value: "14", unit: "min", delta: "−6 min", good: true, weeks: [31, 28, 27, 24, 22, 20, 17, 14] },
  { id: "wait", name: "Queue wait", value: "3.2", unit: "min", delta: "−2.9 min", good: true, weeks: [9, 8.4, 8.8, 7.1, 6.6, 6.1, 4.0, 3.2] },
  { id: "fail", name: "Failed ships", value: "14", unit: "%", delta: "−3 pts", good: true, weeks: [22, 21, 20, 20, 19, 17, 17, 14] },
  { id: "cost", name: "Rented cost", value: "$127", unit: "a month", delta: "+$19", good: false, weeks: [81, 86, 94, 99, 104, 108, 108, 127] },
  { id: "rest", name: "Time resting", value: "31", unit: "%", delta: "+9 pts", good: true, weeks: [4, 6, 9, 12, 18, 22, 22, 31] },
  { id: "cache", name: "Cache hits", value: "77", unit: "%", delta: "+1 pt", good: true, weeks: [68, 70, 71, 73, 75, 76, 76, 77] },
];
export const REVIEW = {
  week: "Week of Dec 7",
  proposals: [
    { id: "p1", text: "Remove Nimbus from the outside services parley names", why: "71 passes in 230 runs; the 159 failed runs cost 118 pod-hours", effect: "parley builds wait on owned slots, about 1.5 min more queue wait" },
    { id: "p2", text: "Pause the Ember probe from 01:00 to 07:00", why: "720 requests a day keep both Embers from resting", effect: "Resting time rises from 31% to about 38%" },
    { id: "p3", text: "Hold heron at 2 slots above 90°C", why: "CPU at 93 to 94°C for 2 h 20 min today", effect: "About 40 s more queue wait while hot" },
    { id: "p4", text: "Reclaim 96 GB of idle worktrees on kestrel", why: "164 worktrees, 118 idle for more than 7 days", effect: "Nothing lost; each is parked as a bundle on Vault first" },
  ],
};

export const NEEDS = [
  { id: "n1", from: "kestrel", text: "The test phone is plugged into kestrel. Arm it for device tests for 1 hour?", yes: "Arm for 1 hour", no: "Decline" },
  { id: "n2", from: "AI", text: "Pause the Ember probe from 01:00 to 07:00 so both Embers can rest?", yes: "Approve", no: "Decline" },
  { id: "n3", from: "AI", text: "Hold heron at 2 slots until its CPU is under 90°C?", yes: "Approve", no: "Decline" },
];

export const DECISIONS = [
  { at: "19:58", who: "governor", subject: "wren", from: "yield", to: "rest", why: "On battery at 41%" },
  { at: "19:42", who: "governor", subject: "kestrel", from: "open", to: "yield", why: "The owner started a render" },
  { at: "18:30", who: "AI", subject: "Nimbus pods cap", from: "500 pod-hours", to: "600 pod-hours", why: "Queue wait over 6 min for 3 days. Approved by the owner." },
  { at: "17:05", who: "owner", subject: "heron", from: "open", to: "open, pinned", why: "Code freeze" },
  { at: "15:02", who: "governor", subject: "finch", from: "serving", to: "serving, throttled", why: "81°C under build load" },
  { at: "14:12", who: "governor", subject: "wren", from: "yield", to: "rest", why: "Lid closed" },
  { at: "11:00", who: "owner", repo: "cellar", subject: "cellar AI", from: "any model", to: "local AI only", why: "Set on the Repos page" },
  { at: "09:30", who: "AI", subject: "Trial credits lane", from: "open", to: "rest", why: "0 runs in 30 days. Approved by the owner." },
];

export const ENROLL = {
  command: "curl -fsS https://aerie.example/enroll | sh",
  found: { id: "osprey", profile: { OS: "Linux", CPU: "12 threads", Memory: "32 GB", GPU: "None", Network: "Wired", Power: "Mains" }, suggests: ["builder"] },
};

/**
 * The Parley lab bots. They ran on timers all day; in the plan they are a job on the runner tagged `bots`: one
 * coverage pass when a Parley build lands, a flag for anything that failed, then they stop.
 */
export const BOTS = {
  runner: "heron",
  voice: ["Ivo", "Juno", "Kip", "Lark", "Mira", "Nell"],
  personas: ["Quill", "Rue"],
  pass: null,
  target: 10,
  stages: [["Start all eight bots at once", 1], ["All 28 message actions, each checked", 1], ["One call on every audio profile and one video stream", 5], ["Raise a flag for each failure", 3]],
  last: {
    build: "parley 7be03d1", why: "batch 410 landed", at: 19.1, took: "7.6 s",
    steps: [["done", "0.4 s of 1 s"], ["done", "0.8 s of 1 s, 28 of 28"], ["failed", "4.1 s of 5 s: Mira could not hear Nell"], ["done", "2.3 s of 3 s, 1 flag"]],
    flagged: ["f4"],
  },
  passes: [[19.1, false], [17.9, true], [16.4, true], [15.2, true], [13.9, true], [13.2, true], [11.6, true], [10.4, true], [9.9, true], [8.7, true]],
  measured: {
    builds: 12, budget: "under 3 min",
    before: "On timers all day. All 28 actions took about 140 min at random, and a call failure showed 5 to 25 min after a restart",
    nodes: "Eight fresh nodes are ready in 0.4 s and in one group in 3.8 s. A group message reaches the other seven in 3.1 ms at the median, 5.6 ms at worst",
  },
  always: [["Help desk", "Answers questions from testers"], ["Logbot", "Records what is said in the channels"]],
};

export const repoOf = (id) => REPOS.find((r) => r.id === id) ?? { id, cls: "private", ai: "any" };
export const machineOf = (id) => MACHINES.find((m) => m.id === id);
export const jobOf = (id) => JOBS.find((j) => j.id === id);
export const laneOf = (id) => LANES.find((l) => l.id === id);
export const clock = (h) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

/**
 * Where an agent can be at one moment, left to right as its work moves: the AI it thinks on, the machine or outside
 * service that builds for it, a device that tests it, the lander. `job` is the name a queued job uses for the place.
 * `max` is the most the place takes at once, in `unit`; `kind` says where that number comes from (proven under load,
 * theoretical from its specs, or a cap that was set) and `proof` is the evidence. `ai` marks a place an agent thinks on.
 */
export const PLACES = [
  { id: "lumen", group: "AI", name: "Lumen pool", href: "#accounts", ai: true, unit: "sessions", max: 48, kind: "proven", proof: "the most the 4 accounts held at once without a refusal, on Dec 3" },
  { id: "embers", name: "Embers", opens: "machine:ember-1", ai: true, unit: "slots", max: 4, kind: "set", proof: "2 model slots on each of the 2 Embers" },
  { id: "heron", group: "Owned", name: "heron", job: "heron", opens: "machine:heron", unit: "slots", max: 3, kind: "proven", proof: "its 24 threads fit 4, and 4 at once pushed the CPU past 95°C" },
  { id: "kestrel", name: "kestrel", job: "kestrel", opens: "machine:kestrel", unit: "slots", max: 3, kind: "proven", proof: "3 at once held for a full day with the desktop still responsive" },
  { id: "wren", name: "wren", job: "wren", opens: "machine:wren", unit: "slots", max: 2, kind: "theoretical", proof: "8 cores and 16 GB fit 2 macOS builds; it has never run 2 at once" },
  { id: "pods", group: "Rented", name: "Nimbus pods", job: "Nimbus pods", opens: "lanes:rented", ai: true, unit: "pods", max: 12, kind: "set", proof: "12 at once keeps the month under 600 pod-hours" },
  { id: "servers", name: "Servers", job: "Stackyard servers", opens: "lanes:rented", unit: "servers", max: 4, kind: "set", proof: "4 at once stays under $40 a month" },
  { id: "cloud", group: "Hosted", name: "Lumen cloud", opens: "lanes:hosted", ai: true, unit: "sessions", max: 10, kind: "theoretical", proof: "10 across the 4 Studio plans; the most it has run at once is 4" },
  { id: "emulators", group: "Device", name: "Emulators", opens: "lanes:device", unit: "emulators", max: 4, kind: "proven", proof: "4 fit heron's memory; a fifth was killed", held: 2 },
  { id: "simulators", name: "Simulators", opens: "lanes:device", unit: "simulators", max: 2, kind: "theoretical", proof: "2 fit wren's 16 GB; it has never run 2 at once" },
  { id: "lander", group: "Landing", name: "Lander", opens: "stage:lander", unit: "changes", max: 8, kind: "set", proof: "the lander checks 8 changes at once" },
];
export const placeOf = (id) => PLACES.find((p) => p.id === id);
for (const [i, p] of PLACES.entries()) p.hist = Array.from({ length: 12 }, (_, t) => (p.id === "wren" || p.id === "simulators" ? 0 : Math.min(9, 2 + ((i * 5 + t * 3) % 6) + (p.id === "heron" || p.id === "lumen" ? 2 : 0))));

/** A run is one ask fanned out to agents. `tasks` is how many changes it plans, `landed` how many are on main. */
export const RUNS = [
  { id: "r1", repo: "parley", title: "video rooms rewrite", kind: "workflow", by: "owner", started: 18.9, tasks: 180, landed: 63, refused: 4, hist: [3, 5, 4, 6, 8, 7, 9, 6, 7, 9, 8, 7] },
  { id: "r2", repo: "inkwell", title: "component split", kind: "workflow", by: "owner", started: 19.6, tasks: 40, landed: 22, refused: 1, hist: [0, 0, 2, 4, 5, 4, 6, 5, 4, 6, 5, 4] },
  { id: "r3", repo: "marlin", title: "android e2e flakes", kind: "issue runs", by: "engine", flag: "f5", started: 20.0, tasks: 6, landed: 2, refused: 0, hist: [0, 0, 0, 0, 0, 0, 2, 3, 2, 4, 3, 3] },
  { id: "r4", repo: "depot", title: "clean-up flag", kind: "chat", by: "owner", started: 20.1, tasks: 3, landed: 1, refused: 0, hist: [0, 0, 0, 0, 0, 0, 0, 2, 4, 3, 2, 3] },
  { id: "r5", repo: "parley", title: "batch 411 build failure", kind: "fixer", by: "engine", flag: "f2", started: 19.8, tasks: 1, landed: 0, refused: 0, hist: [0, 0, 0, 0, 3, 5, 4, 6, 5, 4, 5, 6] },
  { id: "r6", repo: "aerie", title: "duplicate job after a restart", kind: "issue run", by: "engine", flag: "f6", started: 20.2, tasks: 1, landed: 0, refused: 0, hist: [0, 0, 0, 0, 0, 0, 0, 0, 3, 4, 2, 1] },
  { id: "r7", repo: "courier", title: "lint rules", kind: "issue run", by: "engine", flag: "f7", started: 20.1, tasks: 2, landed: 1, refused: 0, hist: [0, 0, 0, 0, 0, 0, 0, 3, 4, 3, 4, 3] },
  { id: "r8", repo: "gauge", title: "bench tuning", kind: "chat", by: "owner", started: 19.2, tasks: 4, landed: 3, refused: 0, hist: [0, 4, 5, 3, 0, 0, 2, 4, 0, 0, 0, 0] },
  { id: "r10", repo: "parley", title: "Mira could not hear Nell", kind: "flag run", by: "engine", flag: "f4", started: 19.15, tasks: 1, landed: 0, refused: 0, hist: [2, 4, 5, 3, 4, 6, 5, 4, 3, 5, 4, 5] },
  { id: "r9", repo: "cellar", title: "build fix", kind: "chat", by: "owner", started: 20.3, tasks: 2, landed: 0, refused: 0, hist: [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 3] },
];
export const runOf = (id) => RUNS.find((r) => r.id === id);

export const AGENT_TASKS = ["capture pipeline", "encoder settings", "stage layout", "strings.json keys", "room picker", "audio mix", "relay handshake", "frame pacing", "window list", "permissions prompt", "cursor overlay", "bitrate ladder", "viewer grid", "pause and resume", "thumbnail cache", "hotkeys", "error states", "reconnect", "stats overlay", "tile sizing"];
export const AGENT_GATES = ["fmt", "clippy", "build", "test"];

/**
 * An agent is one AI session. `home` is the place it thinks on and `place` where it is now. `doing` is thinking,
 * working (thinks and builds in one outside session), building, testing, waiting, failed or idle. `heat` is its request
 * rate from 0 to 1 and `hist` its turns in each of the last twelve 5 minutes.
 */
export const AGENTS = [];
/** A change an agent submitted: the lander checks it by itself, then lands it in a batch. */
export const CHANGES = [];

const SEATS = [
  ["r1", "a", "lumen", [["lumen", "thinking", 19], ["lumen", "waiting", 2, "quota"], ["heron", "waiting", 7], ["heron", "failed", 2], ["kestrel", "waiting", 2], ["wren", "waiting", 1], ["pods", "building", 4], ["emulators", "testing", 1], ["emulators", "waiting", 1], ["lumen", "idle", 3]]],
  ["r2", "b", "pods", [["pods", "working", 4], ["pods", "failed", 1]]],
  ["r2", "c", "cloud", [["cloud", "working", 3]]],
  ["r3", "d", "lumen", [["lumen", "thinking", 1], ["emulators", "waiting", 1], ["heron", "waiting", 1]]],
  ["r4", "e", "lumen", [["lumen", "thinking", 2]]],
  ["r5", "fixer:", "lumen", [["lumen", "thinking", 1]]],
  ["r6", "f", "lumen", [["lumen", "thinking", 1]]],
  ["r7", "g", "pods", [["pods", "working", 1]]],
  ["r8", "h", "lumen", [["lumen", "idle", 1]]],
  ["r10", "x", "lumen", [["lumen", "thinking", 1]]],
  ["r9", "m", "embers", [["embers", "thinking", 1]]],
];
const STATUS = { thinking: "running", working: "running", building: "running", testing: "running", waiting: "waiting", failed: "failed", idle: "queued" };
export const statusOf = (doing) => STATUS[doing];
const MODELS = { lumen: "lumen-large", embers: "local-small", pods: "Nimbus pod", cloud: "Lumen cloud session" };

for (const [run, prefix, home, seats] of SEATS) {
  let n = prefix === "fixer:" ? 57 : 0;
  for (const [place, doing, count, why] of seats) {
    for (let i = 0; i < count; i += 1) {
      n += 1;
      const k = AGENTS.length;
      const id = `${prefix}${prefix === "fixer:" ? n : String(n).padStart(2, "0")}`;
      const gate = AGENT_GATES[k % AGENT_GATES.length];
      const account = home === "lumen" ? `lumen-${why === "quota" ? 1 + (i % 2) : 3 + (k % 2)}` : home === "embers" ? "ember-1" : null;
      const busy = doing === "thinking" || doing === "working";
      const agent = {
        id, run, home, place, doing, account, model: MODELS[home],
        task: run === "r5" ? "merge two edits of strings.json" : AGENT_TASKS[k % AGENT_TASKS.length],
        step: doing === "waiting" ? (why === "quota" ? `${account}'s 5-hour window, resets ${account === "lumen-1" ? "21:10" : "22:40"}` : place === "emulators" ? "an emulator" : `a slot on ${placeOf(place).name}`) : doing === "failed" ? `failed at ${gate}` : doing === "building" || doing === "testing" ? gate : doing === "idle" ? "its next task" : "",
        since: NOW - (2 + ((k * 7) % 23)) / 60,
        heat: busy ? 0.35 + ((k * 37) % 60) / 100 : doing === "building" || doing === "testing" ? 0.4 : 0,
        hist: Array.from({ length: 12 }, (_, t) => (doing === "idle" && t > 8 ? 0 : (k * 5 + t * 3) % 9)),
        tokens: 180 + ((k * 53) % 900), landed: (k * 3) % 4, failed: doing === "failed" ? 1 : 0,
        builds: k % 2, need: 1 + (k % 2), left: 4 + ((k * 11) % 40), quota: why === "quota",
      };
      AGENTS.push(agent);
      if (!placeOf(place).job || (doing !== "waiting" && doing !== "building")) continue;
      const running = doing === "building";
      const minutes = 2 + (k % 3);
      agent.job = `k${k}`;
      JOBS.push({
        id: agent.job, agent: id, repo: runOf(run).repo, name: `${place === "wren" ? "ios build" : gate}, ${id}`, state: running ? "running" : "queued",
        needs: place === "wren" ? { OS: "macOS", Arch: "arm64", CPU: "4 cores", Memory: "6 GB" } : { OS: "Linux", CPU: "8 threads", Memory: "6 GB" },
        place: placeOf(place).job, minutes, waits: place === "wren" ? "wren" : undefined,
        reason: place === "wren" ? "wren is the only runner with the macos tag, and it rests on battery" : place === "pods" ? "parley names Nimbus as an outside service; owned slots are full" : `${placeOf(place).name} has the toolchain and a warm cache`,
        at: running ? [NOW - 0.12, NOW - 0.1, NOW - 0.02, NOW + minutes / 60] : [NOW - 0.1, NOW - (1 + (k % 9)) / 60, null, null],
        value: running ? 30 : undefined,
      });
    }
  }
}
QUEUE_TOTAL += JOBS.filter((j) => j.agent && j.state === "queued").length;
for (const [i, [run, agent, status, step]] of [["r1", "a04", "running", "compile check"], ["r1", "a11", "running", "in batch 412"], ["r1", "a17", "running", "in batch 412"], ["r4", "e01", "running", "in batch 412"]].entries()) {
  CHANGES.push({ id: `c${i}`, run, agent, status, step, since: NOW - (3 + i * 2) / 60, left: 5 + i * 3 });
}

/**
 * Continuous flow as one loop: a commit lands, runs in the real app, is exercised by bots and e2e, an issue is flagged,
 * its fix lands. `value` is the time a stage takes now and `weeks` that time in minutes in each of the last eight weeks.
 */
export const LOOP = [
  { id: "landed", name: "Commit landed", value: "14 min", sub: "preflight 6 s, then the lander", weeks: [31, 28, 27, 24, 22, 20, 17, 14], delta: "6 min faster in 8 weeks", opens: "stage:lander" },
  { id: "live", name: "Running in the real app", value: "3 min 40 s", sub: "ring build and install", weeks: [9, 8.4, 8, 7.1, 6, 5.2, 4.2, 3.7], delta: "5 min faster in 8 weeks", opens: "stage:landed" },
  { id: "exercised", name: "Exercised by bots and e2e", value: "5 min 30 s", sub: "bots 7.6 s, e2e 5 min 20 s", weeks: [140, 140, 140, 140, 140, 95, 24, 5.5], delta: "it was 140 min", opens: "loop:exercised" },
  { id: "flagged", name: "Issue flagged", value: "2 s", sub: "after the check that failed", weeks: [20, 20, 18, 14, 9, 4, 0.5, 0.03], delta: "it was 5 to 25 min", href: "#flags" },
  { id: "fixed", name: "Fix landed", value: "38 min", sub: "median for an urgent flag", weeks: [140, 122, 96, 81, 70, 55, 44, 38], delta: "6 min faster than last week", href: "#flags" },
];

/** The newest build running in the real app, and what each detector exercises on it. `stage` is the bot pass stage that covers it. */
export const BUILD = { repo: "parley", sha: "7be03d1", landed: 19.07, live: 19.1 };
export const DETECTORS = [
  { id: "messages", by: "Bots", name: "Message actions", total: 28, done: 28, stage: 1 },
  { id: "audio", by: "Bots", name: "Call, audio profiles", total: 6, done: 5, stage: 2, failed: ["low-bitrate: Mira could not hear Nell"] },
  { id: "video", by: "Bots", name: "Call, video stream", total: 1, done: 1, stage: 2 },
  { id: "personas", by: "Bots", name: "AI personas", total: 2, done: 2, stage: 2 },
  { id: "desktop", by: "e2e", name: "Desktop", total: 24, done: 24 },
  { id: "android", by: "e2e", name: "Android", total: 42, done: 15, job: "j7" },
  { id: "ios", by: "e2e", name: "iOS", total: 18, done: 0, waits: "waits for wren, which rests on battery" },
];

/**
 * What raises flags. `runs` is the agent runs each started in the last 24 hours; the ones without a number start
 * raising flags with the plan. `one` names a single flag of that kind.
 */
export const FLAG_SOURCES = [
  { id: "issue", name: "Issues", one: "issue", runs: 92 },
  { id: "ring", name: "Failed rings", one: "failed ring", runs: 41 },
  { id: "alert", name: "Aerie alerts", one: "Aerie alert", runs: 19 },
  { id: "log", name: "Log fingerprints", one: "log fingerprint", runs: 13 },
  { id: "task", name: "Tasks", one: "task", runs: 7 },
  { id: "feedback", name: "Feedback", one: "feedback", runs: 1 },
  { id: "ship", name: "Failed ships", one: "failed ship" },
  { id: "bot", name: "Lab bots", one: "lab bot failure" },
  { id: "dependency", name: "Dependency alerts", one: "dependency alert" },
  { id: "agent", name: "Agent findings", one: "agent finding" },
  { id: "storage", name: "Storage", one: "storage flag" },
];
export const URGENCIES = [["urgent", "Urgent", "runs at once"], ["normal", "Normal", "next window; a flag the owner filed runs at once"], ["low", "Low", "next window, after normal"]];
export const FLAG_TOTALS = { raised: 204, resolved: 166, dismissed: 24 };

/**
 * A flag is one record: what is wrong or wanted, who raised it, how urgent, the evidence and its state, open or
 * claimed by a run. `owner` marks one the owner filed. Resolved and dismissed flags move to FLAG_HISTORY.
 */
export const FLAGS = [
  { id: "f3", urgency: "urgent", source: "log", repo: "parley", text: "Relay refused 9 calls in 4 min", by: "the Parley app", at: NOW - 0.03, evidence: "relay: 503 no capacity, 9 times from 20:25 to 20:29, build 7be03d1", state: "open", left: 6 },
  { id: "f2", urgency: "urgent", source: "ship", repo: "parley", text: "Batch 411 failed at build", by: "the lander", at: 19.76, evidence: "strings.json: two changes edit the same key, room.title", state: "claimed", run: "r5", claimedAt: 19.8 },
  { id: "f4", urgency: "urgent", source: "bot", repo: "parley", text: "Mira could not hear Nell", by: "the Parley bots", at: 19.13, evidence: "Pass on build 7be03d1, call stage: Mira received 0 audio frames from Nell for 6 s on the low-bitrate profile", state: "claimed", run: "r10", claimedAt: 19.15 },
  { id: "f5", urgency: "normal", source: "issue", repo: "marlin", text: "Android e2e fails 1 run in 6", by: "the owner", owner: true, at: 19.98, evidence: "6 of 38 e2e android runs failed in 7 days, each at the login screen", state: "claimed", run: "r3", claimedAt: 20.0 },
  { id: "f6", urgency: "normal", source: "issue", repo: "aerie", text: "The Runners page lists a job twice after a restart", by: "the owner", owner: true, at: 20.18, evidence: "The same job showed on kestrel and on heron for 41 min", state: "claimed", run: "r6", claimedAt: 20.2 },
  { id: "f7", urgency: "normal", source: "issue", repo: "courier", text: "Lint rules miss unused imports in tests", by: "the owner", owner: true, at: 20.08, evidence: "3 unused imports reached main this week", state: "claimed", run: "r7", claimedAt: 20.1 },
  { id: "f8", urgency: "normal", source: "ring", repo: "inkwell", text: "heron ring failed at the visual diff", by: "the heron ring", at: 19.6, evidence: "5 of 180 pages differ by more than 3 px at 414 wide", state: "open" },
  { id: "f17", urgency: "normal", source: "agent", repo: "aerie", text: "The queue chart counts a cancelled job as waiting", by: "agent f01", at: 20.22, evidence: "Found while fixing the duplicate job; out of scope for that task", state: "open" },
  { id: "f11", urgency: "normal", source: "agent", repo: "depot", text: "The clean-up leaves an empty parent folder", by: "agent e01", at: 20.12, evidence: "/srv/trees/depot holds 3 empty folders after a clean-up", state: "open" },
  { id: "f10", urgency: "normal", source: "agent", repo: "parley", text: "Room picker lists a closed room twice", by: "agent a14", at: 19.9, evidence: "Found while working on the room picker; out of scope for that task", state: "open" },
  { id: "f9", urgency: "normal", source: "dependency", repo: "parley", text: "tlskit 2.4.3 fixes advisory 2026-0098", by: "the dependency scan", at: 16.2, evidence: "parley pins tlskit 2.4.1 in 3 packages", state: "open" },
  { id: "f15", urgency: "normal", source: "task", repo: "gauge", text: "Run the render-time baseline again after the toolchain update", by: "the task list", at: 15.0, evidence: "The last baseline is from Nov 21, before toolchain 2.6", state: "open" },
  { id: "f12", urgency: "low", source: "agent", repo: "inkwell", text: "Table heads wrap at 320px", by: "agent b03", at: 19.2, evidence: "Found while splitting components; out of scope for that task", state: "open" },
  { id: "f13", urgency: "low", source: "alert", repo: null, text: "wren sent no report for 14 min", by: "Aerie", at: 18.4, evidence: "aerie-agent on wren: last report 18:10, next 18:24", state: "open" },
  { id: "f14", urgency: "low", source: "log", repo: "marlin", text: "Android reads the disk on the main thread at launch", by: "the Marlin app", at: 17.8, evidence: "StrictMode: 212 reports in 24 h, all in Prefs.load", state: "open" },
  { id: "f16", urgency: "low", source: "feedback", repo: "parley", text: "The call bar covers the chat input on a small phone", by: "a tester", at: 12.3, evidence: "Feedback form, a 4.7 inch phone, build 2c9d6e4", state: "open" },
  { id: "s1", urgency: "normal", source: "storage", repo: "depot", text: "Linux containers on kestrel are 74 GB against a 35 GB cap after pruning", by: "Aerie", at: NOW - 3.2, evidence: "Pruned yesterday and still 39 GB over the cap in depot's bucket registry", state: "open", bucket: "k-vm" },
  { id: "s2", urgency: "normal", source: "storage", repo: "depot", text: "Script compile cache on heron is growing fast", by: "Aerie", at: NOW - 2.1, evidence: "610,000 files written in a day; 112 GB with no size cap, pruned by age only", state: "open", bucket: "h-node" },
  { id: "s3", urgency: "normal", source: "storage", repo: "depot", text: "104 GB of lander trees on heron /srv belong to no bucket", by: "Aerie", at: NOW - 6.4, evidence: "Almost all parley; no bucket in depot's registry covers the folder", state: "open", bucket: "h-lander" },
  { id: "s4", urgency: "normal", source: "storage", repo: "depot", text: "A tool folder is growing on kestrel C:, a forbidden volume", by: "Aerie", at: NOW - 1.4, evidence: ".agent is 19 GB; 42 GB of AI and development tooling sits on C: in all", state: "open", volume: "kestrel C:" },
];
export const FLAG_HISTORY = [
  { at: "19:44", source: "ring", repo: "aerie", text: "finch ring failed at the type check", to: "resolved", result: "A run landed the fix and the ring passed" },
  { at: "19:20", source: "issue", repo: "parley", text: "The typing indicator stays on after a send", to: "resolved", result: "Landed in batch 410" },
  { at: "18:52", source: "alert", repo: null, text: "heron /srv is 78% full", to: "dismissed", result: "Dismissed by the owner" },
  { at: "18:31", source: "log", repo: "parley", text: "Crash in room teardown, 2 times", to: "resolved", result: "Landed in batch 409" },
  { at: "17:58", source: "ring", repo: "depot", text: "heron ring failed at lint", to: "resolved", result: "A run landed the fix and the ring passed" },
  { at: "17:10", source: "issue", repo: "courier", text: "Flag unused imports in tests", to: "resolved", result: "Landed in batch 407" },
  { at: "16:45", source: "dependency", repo: "inkwell", text: "A new bundler release is out", to: "dismissed", result: "The same flag was already open" },
  { at: "15:30", source: "task", repo: "gauge", text: "Record the test bench's idle power draw", to: "resolved", result: "Landed in batch 405" },
];

/** Routine runs start only inside a window, and a window opens only when heron is cool and AI quota allows. */
export const WINDOWS = { hours: [2, 8, 14, 20], length: 1.5, starts: 24, atOnce: 4, heat: 80, used: { 2: 24, 8: 19, 14: 24, 20: 0 } };
/** The window around now (`at`), the next one, and whether routine runs may start. */
export function windowNow() {
  const at = WINDOWS.hours.find((h) => NOW >= h && NOW < h + WINDOWS.length);
  const next = WINDOWS.hours.find((h) => h > NOW) ?? WINDOWS.hours[0];
  const hot = machineOf("heron").temp >= WINDOWS.heat;
  const full = ACCOUNTS.filter((a) => a.five >= 100).length;
  const quota = ACCOUNTS.length - full >= 2;
  return { at, next, hot, full, quota, open: at != null && !hot && quota };
}

/**
 * A volume is forbidden unless depot lists it as managed. `counted` is the sum of file sizes and `onDisk` what the
 * file system holds for them. `tooling` is what AI and development tools keep on a volume they may not write to.
 */
export const VOLUMES = [
  { machine: "kestrel", name: "D:", state: "managed", size: 2000, free: 780, fs: "NTFS", counted: 1204, onDisk: 1220 },
  { machine: "kestrel", name: "C:", state: "forbidden", tooling: [[".agent", 19], [".cache", 9], [".tools", 6], ["others", 8]] },
  { machine: "heron", name: "/srv", state: "managed", size: 900, free: 172, fs: "ZFS", counted: 1310, onDisk: 728, why: "ZFS shares blocks and compresses" },
  { machine: "wren", name: "Macintosh HD", state: "unlisted", size: 512, free: 132, fs: "APFS", holds: true },
  { machine: "finch", name: "NVMe", state: "unlisted" },
  { machine: "ember-1", name: "NVMe", state: "unlisted" },
  { machine: "ember-2", name: "NVMe", state: "unlisted" },
];

/**
 * A bucket is one place a tool keeps its files. `by` is how it is kept in check today: cap (a size cap), age (pruned by
 * age, no size cap), partly, nocap (in the registry with no cap) or none (in no bucket). `grow` is GB a day and
 * `suggest` a cap that could be proposed as a commit to the depot repo.
 */
export const BUCKETS = [
  { id: "k-edge", machine: "kestrel", name: "Nightly build output", tool: "builder", gb: 184, by: "none", grow: 4.8, pruned: "never", note: "build output of changes that already landed", suggest: 70 },
  { id: "k-repos", machine: "kestrel", name: "Repo checkouts with their build output", tool: "git, cargo", gb: 152, by: "none", grow: 2.1, pruned: "never" },
  { id: "k-scratch", machine: "kestrel", name: "Agent scratch", tool: "agents", gb: 138, by: "partly", grow: 2.9, pruned: "3 days ago", note: "one release build folder is 58 GB" },
  { id: "k-vm", machine: "kestrel", name: "Linux containers", tool: "containers", gb: 74, cap: 35, by: "cap", grow: 0.5, pruned: "yesterday" },
  { id: "k-trees", machine: "kestrel", name: "Agent worktrees", tool: "trees", gb: 66, by: "age", grow: 1.6, pruned: "today 16:00" },
  { id: "k-emu", machine: "kestrel", name: "Emulator images", tool: "Android tools", gb: 44, by: "none", grow: 0, pruned: "never" },
  { id: "k-temp", machine: "kestrel", name: "Tools and agent temp", tool: "agents", gb: 41, by: "none", grow: 0.8, pruned: "never" },
  { id: "k-rust", machine: "kestrel", name: "Rust build cache", tool: "cargo", gb: 36, cap: 40, by: "cap", grow: 1.0, pruned: "today 04:00" },
  { id: "k-models", machine: "kestrel", name: "Models", tool: "local AI", gb: 30, cap: 30, by: "cap", grow: 0, pruned: "6 days ago" },
  { id: "k-app", machine: "kestrel", name: "Agent app data", tool: "agent app", gb: 27, by: "none", grow: 0.4, pruned: "never" },
  { id: "k-images", machine: "kestrel", name: "Container images", tool: "containers", gb: 22, cap: 18, by: "cap", grow: 0.3, pruned: "4 days ago" },
  { id: "k-editor", machine: "kestrel", name: "Old editor data", tool: "editor", gb: 17, by: "none", grow: 0, pruned: "never", note: "its provider is off" },
  { id: "h-node", machine: "heron", name: "Script compile cache", tool: "Node", gb: 112, by: "age", grow: 9.6, fast: true, pruned: "today 04:00", note: "610,000 files written in a day", suggest: 35 },
  { id: "h-lander", machine: "heron", name: "Lander trees", tool: "lander", gb: 104, by: "none", grow: 3.7, pruned: "never", note: "almost all parley", suggest: 50 },
  { id: "h-flow", machine: "heron", name: "Pipeline clones and ring builds", tool: "flow", gb: 96, by: "none", grow: 2.2, pruned: "never" },
  { id: "h-lab", machine: "heron", name: "Lab build output, three folders", tool: "lab", gb: 88, by: "none", grow: 1.6, pruned: "never", suggest: 40 },
  { id: "h-scratch", machine: "heron", name: "Agent scratch", tool: "agents", gb: 79, by: "partly", grow: 3.1, pruned: "2 days ago" },
  { id: "h-rustout", machine: "heron", name: "Shared Rust build output", tool: "cargo", gb: 63, by: "age", grow: 1.9, pruned: "today 04:00" },
  { id: "h-tools", machine: "heron", name: "Tool versions", tool: "version manager", gb: 46, by: "none", grow: 0.3, pruned: "never", note: "leftover downloads are 11 GB" },
  { id: "h-rust", machine: "heron", name: "Rust build cache", tool: "cargo", gb: 33, by: "nocap", grow: 1.2, pruned: "never", suggest: 40 },
  { id: "w-builds", machine: "wren", name: "Two release build folders", tool: "cargo, Xcode", gb: 39, by: "none", grow: 0.5, pruned: "never" },
  { id: "w-rust", machine: "wren", name: "Rust build cache", tool: "cargo", gb: 29, by: "nocap", grow: 0.6, pruned: "never", suggest: 35 },
  { id: "w-sims", machine: "wren", name: "Simulators and Xcode data", tool: "Xcode", gb: 26, by: "none", grow: 0.1, pruned: "never" },
];
