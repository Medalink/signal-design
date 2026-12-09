import { toast, openDialog, closeDialog, formatExactTimestamp, selectTab, flashGlow } from "../src/js/index.js";
import { callPlace } from "./call.js";
import { readParam, writeParam, same, attr, text, show, setIcon, sceneMenu } from "./mock.js";

const NEW_NOTES = [
  "Voice stats open from the call dock",
  "Share an audio file into a voice call",
  "Push to talk names its key in the mute button's tooltip",
  "Whisper checks for updates from relays, from peers and from your own other computers, and installs only releases signed with its release key",
  "Checksums on the update card, so you can compare a release against the one on the website",
  "The update card shows where a release came from, when it was published and how old the build is",
  "A missed direct call leaves a line in the conversation with a button to call back",
  "Voice channels show who is in them before you join",
];
const IMPROVED_NOTES = [
  "People in a voice channel sort by name",
  "A joined voice channel scrolls into view in the sidebar",
  "The call dock keeps mute, deafen and Leave in a column when the sidebar is collapsed",
  "Reconnecting a dropped call keeps your mute and deafen settings",
  "Voice quality adapts faster when a link gets worse, and steps back up more gently once it recovers",
  "Search matches accented names without typing the accents",
  "Images in the feed load a small preview first, so the feed no longer jumps as they arrive",
  "Pasting a long link into the composer keeps the text you already typed",
  "Group invites show how many people are already in the group",
  "Startup is about a second faster on computers with a lot of channels",
];
const FIXED_NOTES = [
  "Push to talk held in a text field now says so",
  "Leaving a call while a sound is playing stops the sound",
  "Unread counts on the rail no longer double after a reconnect",
  "A message you edited while offline is no longer sent twice when the connection comes back",
  "The sidebar no longer jumps to the top when a channel is renamed",
  "Pinned messages open on the right message in channels with several hundred of them",
  "Screen sharing no longer shows a black frame for the first second on some Windows computers",
  "The window remembers its size and position after a restart on a second monitor",
  "Voice settings kept the old microphone after it was unplugged",
];
const REMOVED_NOTES = [
  "The separate voice call page",
  "The level meter on the mute button; your own row in the channel shows when you are speaking",
  "The old Relay stats window; relay stats are under Settings",
];
const SECURITY_NOTES = [
  "Voice relay sessions are rejected once their key has expired",
  "A crafted voice packet can no longer crash or take over the receiving computer",
  "Update manifests signed before the last key rotation are refused",
];
const SHORT_NOTES = () => [
  { group: "New", items: NEW_NOTES.slice(0, 2) },
  { group: "Improved", items: IMPROVED_NOTES.slice(0, 1) },
  { group: "Fixed", items: FIXED_NOTES.slice(0, 1) },
];
const RELEASE_NOTES = () => [
  { group: "New", items: NEW_NOTES },
  { group: "Improved", items: IMPROVED_NOTES },
  { group: "Fixed", items: FIXED_NOTES },
  { group: "Removed", items: REMOVED_NOTES },
];
const NOTE_ORDER = ["Security", "New", "Improved", "Fixed", "Removed"];

const HOUR = 3600000;
const LOADED = Date.now();
const ago = (hours) => LOADED - hours * HOUR;

const SUMS = {
  beta: { blake3: "01f4c54916192b164147369d01d1035da70337e1b867448adf296735a814f7f8", sha256: "4fa54e7fb4503d30bf453c7764aee231c66253a3faa40ead9853f20148582eb4" },
  release: { blake3: "d3d5b09040760158ed316eea732bc8aec72f9edc2818a5d0c49bf62f2383b7bd", sha256: "63c25675e5efca01e64c016fc603266a1ca2781aa7fd9f9911dc1b9dec9784de" },
  tampered: { blake3: "96395cba8fbd120ee7715df35bf6220fe689470d353df01f8a09734437598b49", sha256: "04cae8920001b551e2773bd1107895b916379a2f34e79b6d1a6e00299bb414ce" },
};
const ALGOS = { blake3: "BLAKE3", sha256: "SHA-256" };

const SOURCES = {
  trustedRelay: { kind: "trustedRelay", name: "relay.garden.example" },
  relay: { kind: "relay", name: "relay-eu.example" },
  peer: { kind: "peer", name: "Ines", who: "extra" },
  own: { kind: "own", name: "Dana's desktop" },
};
const SOURCE_KINDS = {
  trustedRelay: { label: "Trusted relay", icon: "shield-check", tone: "success" },
  relay: { label: "Relay", icon: "globe" },
  peer: { label: "Peer", icon: "person" },
  own: { label: "Your desktop app", icon: "desktop" },
};

const base = () => ({
  status: "none",
  kind: "update",
  route: "inApp",
  expired: false,
  current: "2.26.35-beta",
  version: "2.26.36-beta",
  size: "17.9 MB",
  channel: "beta",
  source: SOURCES.trustedRelay,
  released: ago(3),
  checksums: SUMS.beta,
  installer: null,
  progress: null,
  failure: null,
  notes: RELEASE_NOTES(),
  dismissed: false,
  detail: false,
  revoked: null,
});

const scene = (label, patch, { real = true, tag } = {}) => ({ label, tag, real, make: () => ({ ...base(), ...patch() }) });
const offer = (patch = {}) => () => ({ status: "available", ...patch });
const securityNotes = () => [{ group: "Security", items: SECURITY_NOTES }, ...RELEASE_NOTES()];
const securityRelease = { kind: "security", notes: securityNotes(), released: ago(0.7) };

const UPDATE_SCENES = {
  none: scene("No update", () => ({}), { tag: "None" }),
  available: scene("Update available (beta)", offer()),
  release: scene("Update available (release channel)", offer({ channel: "release", current: "2.26.35", version: "2.26.36", checksums: SUMS.release })),
  details: scene("Details open", offer({ detail: true })),
  "details-short": scene("Details open, short notes", offer({ detail: true, notes: SHORT_NOTES() })),
  "details-empty": scene("Details open, no notes", offer({ detail: true, notes: [] })),
  "from-relay": scene("Details open, from a relay", offer({ detail: true, source: SOURCES.relay })),
  "from-peer": scene("Details open, from a peer", offer({ detail: true, source: SOURCES.peer })),
  "from-own": scene("Details open, from your desktop app", offer({ detail: true, source: SOURCES.own })),
  downloading: scene("Downloading, 42%", () => ({ status: "downloading", progress: { percent: 42, speed: "2.1 MB/s", eta: "0:06" } })),
  "downloading-unknown": scene("Downloading, no progress reported", () => ({ status: "downloading" })),
  installing: scene("Installing", () => ({ status: "installing", installer: SUMS.beta })),
  ready: scene("Restart to finish", () => ({ status: "ready", installer: SUMS.beta })),
  failed: scene("Download failed", () => ({ status: "failed", failure: { reason: "Could not reach the update server.", attempts: 1 } })),
  mismatch: scene("Download failed, installer does not match", () => ({ status: "failed", installer: SUMS.tampered, failure: { reason: "The installer does not match the signed release.", attempts: 1 } })),
  expired: scene("Release expired", offer({ expired: true, released: ago(8 * 24) })),
  security: scene("Security update", offer(securityRelease)),
  reinstall: scene("Reinstall available", offer({ kind: "reinstall", current: "2.26.36-beta", notes: [] })),
  reminded: scene("Reminded later (banner gone, gear dot lit)", offer({ dismissed: true })),
  manual: scene("This build cannot update itself", offer({ route: "manual" })),
  revoked: scene("Version revoked (dialog)", offer({ ...securityRelease, revoked: { reason: "A crafted voice packet can run code on the receiving computer." } })),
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
    badge: (u) => KINDS[u.kind].badge,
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
    buttons: ["details", "install", "dismiss"],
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

const MOTION = {
  available: { glow: "follow breathe", circuit: true },
  downloading: { glow: "follow", circuit: true, run: true },
  installing: { glow: "follow", busy: true, circuit: true, run: true },
  ready: { glow: "follow breathe", circuit: true },
  failed: { glow: "follow", flash: true },
  expired: { glow: "follow" },
  manual: { glow: "follow breathe" },
};
const CALM_TEMPO = 0.8;
const FULL_TEMPO = 3;

const phaseOf = (u) => (u.status === "none" ? null : u.expired ? "expired" : u.status === "available" && u.route === "manual" ? "manual" : u.status);

let update = UPDATE_SCENES.none.make();
let sceneId = "none";
let refs;
let sums;
let place = null;
let ticker = 0;
let shownPhase = null;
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
  set({ status: "downloading", failure: null, installer: null, progress: progressAt(0) });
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
  set({ status: "installing", progress: null, installer: update.checksums });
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

function writeMotion(phase, visible) {
  const M = MOTION[phase];
  const entered = visible && phase !== shownPhase;
  shownPhase = visible ? phase : null;
  attr(refs.glow, "data-sd-glow", M.glow);
  attr(refs.banner, "aria-busy", M.busy ? "true" : null);
  if (entered && M.flash) requestAnimationFrame(() => flashGlow(refs.banner));
  attr(refs.banner, "data-sd-decor", visible && M.circuit ? "circuit" : null);
  const heat = M.run ? (phase === "downloading" ? (update.progress?.percent ?? 0) / 100 : 1) : 0;
  attr(refs.banner, "data-sd-decor-direction", M.run ? "ltr" : "rtl");
  attr(refs.banner, "data-sd-decor-tempo", (CALM_TEMPO + (FULL_TEMPO - CALM_TEMPO) * heat).toFixed(2));
  refs.banner.style.setProperty("--update-heat", heat.toFixed(2));
}

function writeBanner(phase) {
  const visible = !!phase && !update.dismissed;
  show(refs.banner, visible);
  if (!phase || !visible) {
    shownPhase = null;
    attr(refs.banner, "data-sd-decor", null);
  }
  if (!phase) return text(refs.announce, "");
  const P = PHASES[phase];
  const u = update;
  attr(refs.banner, "data-tone", P.tone?.(u));
  attr(refs.banner, "data-phase", phase);
  writeMotion(phase, visible);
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
  show(refs.groups, groups.length > 0);
  show(refs["notes-empty"], groups.length === 0);
}

const CHECKS = {
  pending: { text: "Checked after download", icon: "clock" },
  match: { text: "Matches", icon: "check", tone: "success" },
  mismatch: { text: "Does not match", icon: "close", tone: "danger" },
};
const checkOf = (u, algo) => (!u.installer ? "pending" : u.installer[algo] === u.checksums[algo] ? "match" : "mismatch");
const overallCheck = (u) => {
  const keys = Object.keys(ALGOS).map((algo) => checkOf(u, algo));
  return keys.includes("mismatch") ? "mismatch" : keys.includes("pending") ? "pending" : "match";
};

function writeHash(el, hex) {
  if (el.textContent.replaceAll(" ", "") === hex) return;
  const blocks = hex.match(/.{8}/g).map((block, i) => {
    const span = Object.assign(document.createElement("span"), { textContent: block });
    span.style.setProperty("--i", String(i));
    return span;
  });
  el.replaceChildren(...blocks.flatMap((block, i) => (i ? [" ", block] : [block])));
}
function writeSums(u) {
  for (const [algo, ref] of Object.entries(sums)) {
    const hash = u.checksums[algo];
    const key = checkOf(u, algo);
    const check = CHECKS[key];
    writeHash(ref.hash, hash);
    attr(ref.copy, "data-sd-copy", hash);
    text(ref["state-text"], check.text);
    attr(ref.state, "data-tone", check.tone);
    setIcon(ref.state, check.icon);
    attr(ref.hash, "data-tone", check.tone);
    attr(ref.installer, "data-tone", check.tone);
    show(ref["installer-row"], key !== "pending");
    if (key !== "pending") writeHash(ref.installer, u.installer[algo]);
  }
  const overall = CHECKS[overallCheck(u)];
  show(refs["sums-dot"], !!overall.tone);
  attr(refs["sums-dot"], "data-tone", overall.tone);
  attr(refs["sums-tab"], "aria-description", overall.tone ? `Installer ${overall.text.toLowerCase()}` : null);
}

function writeWhen(name, ms) {
  attr(refs[`${name}-age`], "datetime", new Date(ms).toISOString());
  attr(refs[`${name}-age`], "title", formatExactTimestamp(ms).local);
}
function writeRelease(u) {
  const kind = SOURCE_KINDS[u.source.kind];
  setIcon(refs.source, kind.icon);
  text(refs["source-kind"], kind.label);
  text(refs["source-name"], u.source.name);
  refs["source-name"].style.setProperty("--who", u.source.who ? `var(--sd-${u.source.who})` : "");
  attr(refs.source, "data-tone", kind.tone);
  writeWhen("released", u.released);
}

function writeCard(phase) {
  const open = update.detail && !!phase;
  if (open !== refs.card.open) {
    if (open) selectTab(document.getElementById("update-tab-changes"));
    (open ? openDialog : closeDialog)(refs.card);
  }
  if (!phase) return;
  const P = PHASES[phase];
  const u = update;
  text(refs.title, KINDS[u.kind].title);
  text(refs.current, v(u.current));
  text(refs.version, v(u.version));
  text(refs.size, u.size);
  text(refs.channel, CHANNEL[u.channel]);
  writeRelease(u);
  writeSums(u);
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
  "release-page": (event) => {
    event.preventDefault();
    toast(`Opens the release page for ${v(update.version)}`);
  },
  acknowledge: () => set({ revoked: null }),
  "revoked-install": () => {
    set({ revoked: null });
    install();
  },
};

function listen() {
  document.addEventListener("click", (event) => {
    const control = event.target.closest("[data-update]");
    if (control && ACT[control.dataset.update] && !control.disabled) ACT[control.dataset.update](event);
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
  const template = document.getElementById("t-sum").content.firstElementChild;
  sums = Object.fromEntries(Object.entries(ALGOS).map(([algo, label]) => {
    const node = template.cloneNode(true);
    const part = Object.fromEntries([...node.querySelectorAll("[data-sum]")].map((el) => [el.dataset.sum, el]));
    text(part.name, label);
    attr(part.copy, "aria-label", `Copy ${label} checksum`);
    refs.sums.append(node);
    return [algo, part];
  }));
  place = callPlace();
  listen();
  const asked = readParam("update");
  load(UPDATE_SCENES[asked] ? asked : "available");
}
