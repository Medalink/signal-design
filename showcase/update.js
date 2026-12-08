import { toast, openDialog, closeDialog } from "../src/js/index.js";
import { callPlace } from "./call.js";
import { readParam, writeParam, same, attr, text, show, sceneMenu } from "./mock.js";

const RELEASE_NOTES = () => [
  { group: "New", items: ["Voice stats open from the call dock", "Share an audio file into a voice call"] },
  { group: "Improved", items: ["People in a voice channel sort by name", "A joined voice channel scrolls into view in the sidebar"] },
  { group: "Fixed", items: ["The mic meter no longer reads as signal strength", "Push to talk held in a text field now says so"] },
];
const SECURITY_NOTES = { group: "Security", items: ["Voice relay sessions are rejected once their key has expired"] };
const REMOVED_NOTES = { group: "Removed", items: ["The separate voice call page"] };
const NOTE_ORDER = ["Security", "New", "Improved", "Fixed", "Removed"];

const base = () => ({
  status: "none",
  kind: "update",
  route: "inApp",
  expired: false,
  current: "2.26.35-beta",
  version: "2.26.36-beta",
  size: "17.9 MB",
  channel: "beta",
  progress: null,
  failure: null,
  notes: RELEASE_NOTES(),
  dismissed: false,
  detail: false,
  revoked: null,
});

const scene = (label, patch, { real = true, tag } = {}) => ({ label, tag, real, make: () => ({ ...base(), ...patch() }) });
const offer = (patch = {}) => () => ({ status: "available", ...patch });
const securityNotes = () => [SECURITY_NOTES, ...RELEASE_NOTES()];

const UPDATE_SCENES = {
  none: scene("No update", () => ({}), { tag: "None" }),
  available: scene("Update available (beta)", offer()),
  release: scene("Update available (release channel)", offer({ channel: "release", current: "2.26.35", version: "2.26.36", notes: [...RELEASE_NOTES(), REMOVED_NOTES] })),
  details: scene("Details open", offer({ detail: true })),
  downloading: scene("Downloading, 42%", () => ({ status: "downloading", progress: { percent: 42, speed: "2.1 MB/s", eta: "0:06" } })),
  "downloading-unknown": scene("Downloading, no progress reported", () => ({ status: "downloading" })),
  installing: scene("Installing", () => ({ status: "installing" })),
  ready: scene("Restart to finish", () => ({ status: "ready" })),
  failed: scene("Download failed", () => ({ status: "failed", failure: { reason: "Could not reach the update server.", attempts: 1 } })),
  expired: scene("Release expired", offer({ expired: true })),
  security: scene("Security update", offer({ kind: "security", notes: securityNotes() })),
  reinstall: scene("Reinstall available", offer({ kind: "reinstall", current: "2.26.36-beta", notes: [] })),
  reminded: scene("Reminded later (banner gone, gear dot lit)", offer({ dismissed: true })),
  manual: scene("This build cannot update itself", offer({ route: "manual" })),
  revoked: scene("Version revoked (dialog)", offer({ kind: "security", notes: securityNotes(), revoked: { reason: "A crafted voice packet can run code on the receiving computer." } })),
};

const CHANNEL = { beta: "Beta", release: "Release" };
const EXPIRED = "This release has expired. A fresh one has to be published.";
const RESTART = "Restart Whisper to finish updating.";
const MANUAL = "This build cannot install updates automatically. Download the latest build to update.";
const REINSTALL = "This manifest republishes the current semantic version with a newer package. Install it to replace your existing build.";
const v = (version) => `v${version}`;
const percentOf = (u) => `${Math.round(u.progress.percent)}%`;

const KINDS = {
  update: { title: "Update available", main: "Install update", short: "Update", tone: "pending" },
  security: { title: "Security update", main: "Install update", short: "Update", tone: "danger", badge: { text: "Security", tone: "danger" } },
  reinstall: { title: "Reinstall available", main: "Reinstall update", short: "Reinstall", tone: "pending", note: REINSTALL },
};

const PHASES = {
  available: {
    word: "available",
    tone: (u) => KINDS[u.kind].tone,
    lead: (u) => KINDS[u.kind].title,
    facts: (u) => [v(u.version), u.size],
    badge: (u) => KINDS[u.kind].badge ?? { text: CHANNEL[u.channel] },
    buttons: ["details", "install", "dismiss"],
    install: (u) => KINDS[u.kind].short,
    main: (u) => ({ label: KINDS[u.kind].main }),
    block: (u) => ({ note: KINDS[u.kind].note }),
    installs: true,
    run: () => download(),
  },
  downloading: {
    word: "downloading",
    tone: () => "pending",
    lead: () => "Downloading update",
    facts: (u) => (u.progress ? [percentOf(u), u.progress.speed, u.progress.eta] : []),
    buttons: ["details"],
    meter: (u) => ({
      name: "Update download",
      label: u.progress ? `Downloading… ${percentOf(u)}` : "Downloading…",
      readout: u.progress ? `${u.progress.speed} · ${u.progress.eta}` : "",
      value: u.progress ? u.progress.percent : null,
    }),
    main: () => ({ label: "Downloading…", disabled: true }),
    installs: true,
  },
  installing: {
    word: "installing",
    tone: () => "pending",
    lead: () => "Installing update",
    text: () => "Whisper will restart.",
    buttons: [],
    meter: () => ({ name: "Update installation", label: "Installing… Whisper will restart.", readout: "", value: null }),
    main: () => ({ label: "Installing…", disabled: true }),
  },
  ready: {
    word: "ready",
    tone: () => "pending",
    lead: () => "Update ready",
    text: () => RESTART,
    buttons: ["install", "dismiss"],
    install: () => "Restart",
    main: () => ({ label: "Restart" }),
    block: () => ({ note: RESTART }),
    installs: true,
    run: () => installing(),
  },
  failed: {
    word: "failed",
    tone: () => "danger",
    lead: () => "Update failed",
    text: (u) => u.failure.reason,
    buttons: ["details", "install", "dismiss"],
    install: () => "Retry",
    main: () => ({ label: "Retry download" }),
    block: (u) => ({ failure: u.failure }),
    installs: true,
    run: () => download(),
  },
  expired: {
    word: "expired",
    lead: () => "Update expired",
    text: () => EXPIRED,
    buttons: ["dismiss"],
    block: () => ({ note: EXPIRED }),
  },
  manual: {
    word: "available",
    tone: () => "warning",
    lead: (u) => `${v(u.version)} is available`,
    text: () => "This build cannot install updates automatically.",
    buttons: ["install", "dismiss"],
    install: () => "Download",
    main: () => ({ label: "Download" }),
    block: () => ({ note: MANUAL }),
    run: () => toast("Opens the download page for the latest build"),
  },
};

const phaseOf = (u) => (u.status === "none" ? null : u.expired ? "expired" : u.status === "available" && u.route === "manual" ? "manual" : u.status);

let update = UPDATE_SCENES.none.make();
let sceneId = "none";
let refs;
let place = null;
let ticker = 0;
let settle = 0;

const shown = (u) => (u.status === "none" ? { status: "none" } : u);
const closed = (u) => ({ ...shown(u), detail: false });
const sceneOf = (u) => {
  const ids = Object.keys(UPDATE_SCENES);
  return ids.find((id) => same(shown(UPDATE_SCENES[id].make()), shown(u))) ?? ids.find((id) => same(closed(UPDATE_SCENES[id].make()), closed(u))) ?? null;
};

const STEPS = 24;
const TICK_MS = 250;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const progressAt = (step) => ({
  percent: (step / STEPS) * 100,
  speed: `${(2.1 + 0.3 * Math.sin(step / 3)).toFixed(1)} MB/s`,
  eta: step === 0 ? "-:--" : clock(Math.ceil(((STEPS - step) * TICK_MS) / 1000)),
});

function stopRun() {
  clearInterval(ticker);
  clearTimeout(settle);
  ticker = settle = 0;
}
function download() {
  stopRun();
  let step = 0;
  set({ status: "downloading", failure: null, progress: progressAt(0) });
  ticker = setInterval(() => {
    step += 1;
    set({ progress: progressAt(step) });
    if (step < STEPS) return;
    clearInterval(ticker);
    settle = setTimeout(installing, TICK_MS);
  }, TICK_MS);
}
function installing() {
  stopRun();
  set({ status: "installing", progress: null });
  settle = setTimeout(restart, 1500);
}
function restart() {
  stopRun();
  const next = update.version;
  set({ ...base(), current: next });
  toast(`Whisper restarted on ${v(next)}`);
}

function set(patch) {
  Object.assign(update, patch);
  sceneId = sceneOf(update);
  if (sceneId) writeParam("update", sceneId);
  sync();
}
function load(id) {
  stopRun();
  sceneId = id;
  update = UPDATE_SCENES[id].make();
  sync();
}

function writeBar(bar, { name, value }) {
  attr(bar, "aria-label", name);
  attr(bar, "data-state", value === null ? "indeterminate" : null);
  attr(bar, "aria-valuenow", value === null ? null : Math.round(value));
  bar.style.setProperty("--value", String(value ?? 0));
}

function writeBanner(phase) {
  const visible = !!phase && !update.dismissed;
  show(refs.banner, visible);
  if (!phase) return text(refs.announce, "");
  const P = PHASES[phase];
  const u = update;
  attr(refs.banner, "data-tone", P.tone?.(u));
  attr(refs.banner, "data-phase", phase);
  text(refs.lead, P.lead(u));
  const facts = P.facts?.(u) ?? [];
  show(refs.facts, facts.length > 0);
  [...refs.facts.children].forEach((el, i) => {
    show(el, i < facts.length);
    text(el, facts[i] ?? "");
  });
  const sentence = P.text?.(u);
  show(refs.text, !!sentence);
  if (sentence) text(refs.text, sentence);
  const badge = P.badge?.(u);
  show(refs.badge, !!badge);
  if (badge) {
    text(refs.badge, badge.text);
    attr(refs.badge, "data-tone", badge.tone);
  }
  for (const name of ["details", "install", "dismiss"]) show(refs[name], P.buttons.includes(name));
  if (P.buttons.includes("install")) text(refs.install, P.install(u));
  const meter = P.meter?.(u);
  show(refs.strip, !!meter);
  if (meter) writeBar(refs.strip, meter);
  text(refs.announce, visible ? `${P.lead(u)}${sentence ? `. ${sentence}` : ""}` : "");
}

function noteGroup({ group, items }) {
  const section = document.createElement("div");
  section.className = "sd-update-group";
  const head = document.createElement("h4");
  head.className = "sd-label";
  head.textContent = group;
  const list = document.createElement("ul");
  list.className = "sd-update-list";
  list.append(...items.map((item) => Object.assign(document.createElement("li"), { textContent: item })));
  section.append(head, list);
  return section;
}
function writeNotes(notes) {
  const signature = JSON.stringify(notes);
  if (refs.groups.dataset.shown === signature) return;
  refs.groups.dataset.shown = signature;
  const groups = NOTE_ORDER.map((name) => notes.find((n) => n.group === name)).filter((n) => n?.items.length);
  refs.groups.replaceChildren(...groups.map(noteGroup));
  show(refs.notes, groups.length > 0);
}

function writeCard(phase) {
  const open = update.detail && !!phase;
  if (open !== refs.card.open) (open ? openDialog : closeDialog)(refs.card);
  if (!phase) return;
  const P = PHASES[phase];
  const u = update;
  text(refs.title, KINDS[u.kind].title);
  text(refs.current, v(u.current));
  text(refs.version, v(u.version));
  text(refs.size, u.size);
  text(refs.channel, CHANNEL[u.channel]);
  writeNotes(u.notes);
  const meter = P.meter?.(u);
  show(refs.progress, !!meter);
  if (meter) {
    text(refs["progress-label"], meter.label);
    text(refs["progress-readout"], meter.readout);
    writeBar(refs.bar, meter);
  }
  const block = P.block?.(u) ?? {};
  show(refs.note, !!block.note);
  if (block.note) text(refs.note, block.note);
  show(refs.failure, !!block.failure);
  if (block.failure) {
    text(refs["failure-reason"], block.failure.reason);
    text(refs["failure-tries"], `Automatic retries: ${block.failure.attempts}`);
  }
  const call = P.installs ? place : null;
  show(refs.call, !!call);
  if (call) text(refs["call-text"], `Installing restarts Whisper and ends your call ${call.kind === "dm" ? "with" : "in"} ${call.name}.`);
  const main = P.main?.(u);
  show(refs["card-install"], !!main);
  if (main) {
    text(refs["card-install"], main.label);
    attr(refs["card-install"], "disabled", !!main.disabled);
  }
}

function writeRevoked() {
  const open = !!update.revoked;
  if (open !== refs.revoked.open) (open ? openDialog : closeDialog)(refs.revoked);
  if (!open) return;
  text(refs["revoked-version"], v(update.current));
  text(refs["revoked-reason"], update.revoked.reason);
  text(refs["revoked-install"], `Update to ${v(update.version)}`);
}

function writeGear(phase) {
  const word = phase ? PHASES[phase].word : null;
  const alarm = phase && PHASES[phase].tone?.(update) === "danger";
  for (const dot of document.querySelectorAll('[data-update="dot"]')) {
    show(dot, !!word);
    attr(dot, "data-tone", alarm ? "danger" : "success");
  }
  const settings = word ? `Settings, update ${word}` : "Settings";
  attr(refs.settings, "aria-label", settings);
  attr(refs.settings, "data-sd-tip", word ? `Settings · update ${word}` : "Settings");
  attr(refs.more, "aria-label", word ? `Security, network, stats and settings, update ${word}` : "Security, network, stats and settings");
  show(refs.hint, !!word);
  text(refs.hint, word ? `Update ${word}` : "");
}

function writeScene() {
  const current = UPDATE_SCENES[sceneId];
  text(refs["scene-label"], current ? (current.tag ?? current.label) : "Custom");
  for (const item of refs["scene-menu"].querySelectorAll("[data-update-scene]")) attr(item, "aria-checked", String(item.dataset.updateScene === sceneId));
}

function sync() {
  const phase = phaseOf(update);
  writeBanner(phase);
  writeCard(phase);
  writeRevoked();
  writeGear(phase);
  writeScene();
}

const install = () => {
  const run = PHASES[phaseOf(update)]?.run;
  if (run) run();
};
const dismiss = () => set({ dismissed: true, detail: false });
const ACT = {
  details: () => set({ detail: true }),
  install,
  "card-install": install,
  dismiss,
  remind: dismiss,
  acknowledge: () => set({ revoked: null }),
  "revoked-install": () => {
    set({ revoked: null });
    install();
  },
};

function listen() {
  document.addEventListener("click", (event) => {
    const control = event.target.closest("[data-update]");
    if (control && ACT[control.dataset.update] && !control.disabled) ACT[control.dataset.update]();
    const choice = event.target.closest("[data-update-scene]");
    if (choice) {
      document.getElementById("update-scenes").hidePopover();
      writeParam("update", choice.dataset.updateScene);
      load(choice.dataset.updateScene);
    }
  });
  refs.card.addEventListener("close", () => {
    if (update.detail) set({ detail: false });
  });
  refs.revoked.addEventListener("close", () => {
    if (update.revoked) set({ revoked: null });
  });
  document.addEventListener("call-place", () => {
    place = callPlace();
    sync();
  });
}

/**
 * Wires the updater into the page: the banner, the card and the revocation
 * dialog that sit in the markup, the gear dots, and the "Update" segment of the
 * status bar that mountCall() put there. Call it once, after mountCall().
 */
export function mountUpdate() {
  refs = Object.fromEntries([...document.querySelectorAll("[data-update]")].map((el) => [el.dataset.update, el]));
  refs["scene-menu"].innerHTML = sceneMenu(UPDATE_SCENES, "update-scene");
  place = callPlace();
  listen();
  const asked = readParam("update");
  load(UPDATE_SCENES[asked] ? asked : "none");
}
