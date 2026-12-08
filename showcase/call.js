import { toast } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { readParam, writeParam } from "./param.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const CAST = {
  mara: { name: "Mara", initials: "MA", who: "pending" },
  felix: { name: "Felix", initials: "FE", who: "accent" },
  ines: { name: "Ines", initials: "IN", who: "extra" },
  hugo: { name: "Hugo", initials: "HU", who: "accent" },
  rosa: { name: "Rosa", initials: "RO", who: "warning" },
  theo: { name: "Theo", initials: "TH", who: "success" },
  lena: { name: "Lena", initials: "LE", who: "pending" },
};
const ME = { key: "me", me: true, name: "Dana", initials: "DA", who: "success" };
const SOUNDS = ["applause", "doorbell", "rimshot", "trowel"];
const SHARED_FILE = "evening-mix.mp3";

const person = (id, over = {}) => ({
  id, ...CAST[id],
  speaking: false, muted: false, deafened: false, serverMuted: false, camera: false, screen: false, audio: false,
  localMuted: false, volume: 100, audioVolume: 100, ...over,
});
const link = (over = {}) => ({
  tier: "Good", rtt: 42, kbpsIn: 24.1, kbpsOut: 23.8, route: "P2P mesh", switches: 1,
  rttP50: 40, rttP95: 58, jitterP95: 6, jitterBuf: 40, delivery: 99.6, loss: 0.2, lateDrop: 0.3, fec: 1.1, plc: 0.4,
  adaptive: "Tier 2", profile: "Opus, 32 kbps", echoDelay: 34, echoRemoved: 24, overruns: 0, underruns: 0, ...over,
});
const LOBBY = () => ({ greenhouse: ["mara", "felix"] });
const base = () => ({
  phase: "live",
  kind: "channel",
  place: { name: "greenhouse", group: "Garden Club" },
  cap: 8,
  lobby: LOBBY(),
  attempt: 0,
  reason: null,
  me: { muted: false, deafened: false, mode: "continuous", threshold: -40, held: false, inField: false, camera: false, screen: false, audio: null, sound: null },
  people: [person("mara", { speaking: true }), person("felix", { muted: true }), person("hugo")],
  link: link(),
  hint: null,
  incoming: null,
  missed: null,
  notice: null,
  sounds: SOUNDS,
});
const IDLE = () => ({
  phase: "idle", kind: "channel", place: { name: "greenhouse", group: "Garden Club" }, people: [], link: null, attempt: 0, reason: null, hint: null, notice: null, lobby: LOBBY(),
  me: { camera: false, screen: false, audio: null, sound: null, held: false, inField: false },
});

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
function merge(target, patch) {
  for (const [key, value] of Object.entries(patch)) target[key] = isPlain(value) && isPlain(target[key]) ? merge(target[key], value) : value;
  return target;
}
function same(a, b) {
  if (isPlain(a) && isPlain(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => key in b && same(a[key], b[key]));
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => same(value, b[i]));
  return a === b;
}

const MESSAGES = {
  already: "A voice call is already being joined.",
  join: "Could not join the voice channel.",
  mic: "Your microphone stopped working. Whisper switched to another device if one was available. You can pick one in Settings, under Audio.",
};
const HINTS = {
  "echo-off": "Echo cancellation is off. Use headphones.",
  "no-processing": "Use headphones. No echo cancellation yet.",
  "no-audio": "Voice audio is not in this build yet. You can join a channel or call, but nobody can hear or be heard.",
};
const FIELD_NOTE = "Push to talk is held in a text field. Click outside the message box to transmit.";

const scene = (group, label, patch, { real = true, enter } = {}) => ({ group, label, real, enter, make: () => merge(base(), patch()) });
const joined = () => LOBBY().greenhouse.map((id) => person(id, { speaking: id === "mara" }));
const dmWith = (over, people) => ({ kind: "dm", place: { name: "Ines", group: "Direct call" }, people, ...over });
const bad = { tier: "Degraded", rtt: 312, kbpsIn: 11.2, kbpsOut: 10.4, route: "Relay", switches: 22, rttP50: 296, rttP95: 488, jitterP95: 64, jitterBuf: 120, delivery: 92.1, loss: 5.4, lateDrop: 6.3, fec: 3.8, plc: 5.2, adaptive: "Tier 4", profile: "Opus, 12 kbps", echoDelay: 61, echoRemoved: 14, overruns: 3, underruns: 5 };

const SCENES = {
  idle: scene("Joining", "Not in a call", () => ({ phase: "idle", people: [], link: null })),
  joining: scene("Joining", "Connecting", () => ({ phase: "joining", people: [], link: null }), { real: false }),
  alone: scene("Joining", "In a call, alone", () => ({ people: [], link: null, sounds: [] })),
  live: scene("Talking", "In a call", () => ({})),
  ptt: scene("Talking", "Push to talk", () => ({ me: { mode: "ptt" } })),
  "ptt-field": scene("Talking", "Push to talk held in a text field", () => ({ me: { mode: "ptt", held: true, inField: true } })),
  muted: scene("Talking", "Muted", () => ({ me: { muted: true } })),
  deafened: scene("Talking", "Deafened", () => ({ me: { deafened: true } })),
  full: scene("Talking", "Channel full, 8 of 8", () => ({
    people: [
      person("mara", { speaking: true }), person("felix", { serverMuted: true }), person("hugo", { localMuted: true }), person("rosa", { volume: 140 }),
      person("theo", { muted: true }), person("lena"), person("ines"),
    ],
  })),
  screen: scene("Sharing", "Sharing your screen", () => ({ me: { screen: true }, notice: "2 people can't see your screen: no direct connection" })),
  watching: scene("Sharing", "Watching Mara's screen and two cameras", () => ({
    people: [person("mara", { speaking: true, screen: true }), person("felix", { muted: true, camera: true }), person("hugo", { camera: true })],
  })),
  cameras: scene("Sharing", "Cameras only", () => ({
    me: { camera: true },
    people: [person("mara", { speaking: true, camera: true }), person("felix", { muted: true, camera: true }), person("hugo")],
  })),
  audio: scene("Sharing", "Sharing an audio file", () => ({ me: { audio: { name: SHARED_FILE, paused: false } } })),
  constrained: scene("Link", "Constrained link", () => ({ link: link({ tier: "Constrained", rtt: 148, kbpsIn: 14.6, kbpsOut: 13.9, route: "Relay", switches: 9, rttP50: 140, rttP95: 212, jitterP95: 31, jitterBuf: 80, delivery: 96.8, loss: 2.1, lateDrop: 2.2, fec: 2.4, plc: 2.0, adaptive: "Tier 3", profile: "Opus, 20 kbps" }) })),
  degraded: scene("Link", "Degraded link", () => ({ link: link(bad) })),
  waiting: scene("Link", "No voice traffic yet", () => ({ link: null, people: [person("mara"), person("felix", { muted: true }), person("hugo")] })),
  reconnecting: scene("Link", "Reconnecting", () => ({ phase: "reconnecting", attempt: 2, link: null }), { real: false }),
  failed: scene("Link", "Call dropped", () => ({ phase: "failed", reason: { text: "The call dropped unexpectedly.", retryable: true }, people: [], link: null }), { real: false }),
  removed: scene("Link", "Removed from the channel", () => ({ phase: "ended", reason: { from: "greenhouse" }, people: [], link: null }), { real: false }),
  "mic-lost": scene("Link", "Microphone stopped", () => ({}), { enter: () => toast(MESSAGES.mic, { tone: "warning" }) }),
  "echo-off": scene("Link", "Echo cancellation off", () => ({ hint: "echo-off" })),
  "no-audio": scene("Link", "Voice audio not in this build", () => ({ hint: "no-audio", link: null })),
  incoming: scene("Direct calls", "Ines is calling", () => ({ ...IDLE(), incoming: { from: "Ines" } })),
  "incoming-busy": scene("Direct calls", "Ines is calling while you are in a call", () => ({ incoming: { from: "Ines" } })),
  "dm-waiting": scene("Direct calls", "Direct call, Ines has not joined", () => dmWith({ link: null }, [])),
  dm: scene("Direct calls", "Direct call with Ines", () => dmWith({}, [person("ines", { speaking: true })])),
  missed: scene("Direct calls", "Missed call", () => ({ ...IDLE(), missed: { from: "Ines" } })),
};

let sceneId = "idle";
let call = SCENES.idle.make();
let refs;
let transmitting = false;
let menuFor = null;
let retries = 0;
let polls = 0;

const timers = new Map();
const stop = (key) => { clearTimeout(timers.get(key)); timers.delete(key); };
function later(key, ms, fn) {
  stop(key);
  timers.set(key, setTimeout(() => { timers.delete(key); fn(); }, ms));
}
const seen = {};
function watch(key, value, ms, fn) {
  if (seen[key] === value) return;
  seen[key] = value;
  if (value) later(key, ms, fn);
  else stop(key);
}

const inRoom = (c) => c.phase === "live" || c.phase === "reconnecting";
const busyCall = (c) => inRoom(c) || c.phase === "joining";
const TIER = { Excellent: "success", Good: "success", Constrained: "warning", Degraded: "danger", Emergency: "danger" };
const GATE = { joining: "Available once connected", reconnecting: "Available once reconnected", failed: "Available once the call is back", ended: "You are no longer in this call" };
const KEY = "Ctrl";

function statusOf(c) {
  const { me } = c;
  if (c.phase === "failed") return { text: c.reason.text, tone: "danger", action: c.reason.retryable ? "retry" : null };
  if (c.phase === "reconnecting") return { text: `Reconnecting, attempt ${c.attempt}` };
  if (c.phase === "joining") return { text: "Connecting" };
  if (c.phase === "ended") return { text: `You were removed from ${c.reason.from}.`, action: "dismiss" };
  if (me.mode === "ptt" && me.held && me.inField) return { text: FIELD_NOTE };
  if (me.deafened) return { text: "You cannot hear anyone." };
  if (me.muted) return { text: "You are muted." };
  if (!c.people.length) return { text: c.kind === "dm" ? `Waiting for ${c.place.name} to join.` : "Waiting for someone to join." };
  if (me.mode === "ptt" && !me.held) return { text: `Hold ${KEY} to talk`, key: KEY };
  return null;
}

const CONTROLS = {
  mic: (c) => ({ icon: c.me.muted ? "mic-off" : "mic", pressed: c.me.muted, tone: c.me.muted ? "danger" : null, tip: c.me.muted ? "Unmute" : "Mute" }),
  deafen: (c) => ({ icon: c.me.deafened ? "headphones-off" : "headphones", pressed: c.me.deafened, tone: c.me.deafened ? "danger" : null, tip: c.me.deafened ? "Undeafen" : "Deafen" }),
  camera: (c) => ({ pressed: c.me.camera, tone: c.me.camera ? "pending" : null, tip: c.me.camera ? "Turn off camera" : "Turn on camera", needsPeer: `Turn on camera once ${c.place.name} joins` }),
  screen: (c) => ({ pressed: c.me.screen, tone: c.me.screen ? "pending" : null, tip: c.me.screen ? "Stop sharing" : "Share screen", needsPeer: `Share screen once ${c.place.name} joins` }),
  sounds: (c) => ({ tone: c.me.sound || c.me.audio ? "pending" : null, tip: "Sounds" }),
  settings: () => ({ tip: "Voice settings" }),
  leave: () => ({ tone: "danger", tip: "Leave call", always: true }),
};

const over = (warn, danger) => (v) => (v >= danger ? "danger" : v >= warn ? "warning" : null);
const TONES = {
  switches: over(8, 20), loss: over(1, 3), lateDrop: over(1.5, 4), plc: over(1.5, 4),
  delivery: (v) => (v >= 99 ? "success" : v >= 95 ? "warning" : "danger"),
};

const wobble = (v, spread, k) => (reduced.matches ? v : v + Math.sin(polls * 1.3 + k) * spread);
function shownLink(l) {
  return {
    ...l,
    rtt: Math.round(wobble(l.rtt, l.rtt * 0.05, 1)), rttP50: Math.round(wobble(l.rttP50, l.rttP50 * 0.04, 2)), rttP95: Math.round(wobble(l.rttP95, l.rttP95 * 0.04, 3)),
    kbpsIn: wobble(l.kbpsIn, 0.7, 4), kbpsOut: wobble(l.kbpsOut, 0.7, 5), jitterP95: wobble(l.jitterP95, 0.6, 6),
    delivery: Math.min(100, wobble(l.delivery, 0.15, 7)), loss: Math.max(0, wobble(l.loss, l.loss * 0.08, 8)),
    lateDrop: Math.max(0, wobble(l.lateDrop, l.lateDrop * 0.08, 9)), plc: Math.max(0, wobble(l.plc, l.plc * 0.08, 10)),
  };
}

const withMe = (c) => ({ ...ME, muted: c.me.muted, deafened: c.me.deafened, camera: c.me.camera, screen: c.me.screen, audio: !!c.me.audio, speaking: transmitting, serverMuted: false, localMuted: false, volume: 100 });
const byName = (a, b) => a.name.localeCompare(b.name);
const roster = (c) => [withMe(c), ...c.people.map((p) => ({ ...p, key: p.id }))].sort(byName);
const gathered = (c, name) => (c.lobby[name] ?? []).map((id) => ({ ...person(id), key: id, lobby: true })).sort(byName);
const stageTiles = (c) => {
  const everyone = [{ ...withMe(c), id: "me" }, ...c.people];
  const label = (kind, p) => (kind === "camera" ? (p.me ? "You" : `Camera of ${p.name}`) : p.me ? "Your screen" : `Screen shared by ${p.name}`);
  return ["screen", "camera"].flatMap((kind) => everyone.filter((p) => p[kind]).map((p) => ({ key: `${kind}:${p.id}`, kind, label: label(kind, p), p })));
};

const attr =(el, name, value) => {
  const next = value === null || value === false || value === undefined ? null : value === true ? "" : String(value);
  if (el.getAttribute(name) === next) return;
  if (next === null) el.removeAttribute(name);
  else el.setAttribute(name, next);
};
const text = (el, value) => { if (el.textContent !== value) el.textContent = value; };
const show = (el, on) => { if (el.hidden === on) el.hidden = !on; };
function setIcon(button, name) {
  const svg = button.querySelector(":scope > svg");
  if (!name || svg.dataset.icon === name) return;
  svg.insertAdjacentHTML("afterend", icon(name));
  svg.remove();
}
const setLevel = (el, value) => {
  el.style.setProperty("--level", value.toFixed(2));
  attr(el, "aria-valuenow", value.toFixed(2));
};
const DASH = "—";

function reconcile(container, items, make, write, anchor = null) {
  const have = new Map([...container.children].filter((n) => n.dataset.key).map((n) => [n.dataset.key, n]));
  const nodes = items.map((item) => {
    let node = have.get(item.key);
    if (node) have.delete(item.key);
    else {
      node = make(item);
      node.dataset.key = item.key;
    }
    write(node, item);
    return node;
  });
  for (const node of have.values()) node.remove();
  let prev = anchor;
  for (const node of nodes) {
    const expected = prev ? prev.nextElementSibling : container.firstElementChild;
    if (expected !== node && !node.contains(document.activeElement)) (prev ? prev.after(node) : container.prepend(node));
    prev = node;
  }
}
const clone = (id) => document.getElementById(id).content.firstElementChild.cloneNode(true);

function writeDock(c) {
  show(refs.dock, c.phase !== "idle");
  text(refs.title, c.place.name);
  text(refs.place, c.place.group);
  const waiting = c.phase === "joining" || c.phase === "reconnecting";
  show(refs.arcs, waiting);
  show(refs.link, !waiting && inRoom(c));
  attr(refs.arcs, "aria-label", c.phase === "joining" ? "Connecting" : `Reconnecting, attempt ${c.attempt}`);
  const status = statusOf(c);
  show(refs.status, !!status);
  if (status) {
    attr(refs.status, "data-tone", status.tone);
    const signature = status.text + (status.key ?? "");
    if (refs["status-text"].dataset.shown !== signature) {
      refs["status-text"].dataset.shown = signature;
      if (status.key) {
        const kbd = document.createElement("kbd");
        kbd.textContent = status.key;
        refs["status-text"].replaceChildren("Hold ", kbd, " to talk");
      } else refs["status-text"].textContent = status.text;
    }
    show(refs.retry, status.action === "retry");
    show(refs.dismiss, status.action === "dismiss");
  }
  const gate = GATE[c.phase];
  for (const [name, spec] of Object.entries(CONTROLS)) {
    const button = refs[name];
    const state = spec(c);
    const reason = state.always ? null : gate ?? (state.needsPeer && c.kind === "dm" && !c.people.length ? state.needsPeer : null);
    attr(button, "aria-disabled", reason ? "true" : null);
    attr(button, "data-sd-tip", reason ?? state.tip);
    if ("pressed" in state) attr(button, "aria-pressed", String(state.pressed));
    attr(button, "data-tone", state.tone);
    setIcon(button, state.icon);
  }
  show(refs["mic-level"], inRoom(c) && !c.me.muted);
  const a = c.me.audio;
  show(refs.share, !!a && c.phase !== "idle");
  if (a) {
    text(refs["share-name"], a.name);
    const pause = refs["share-pause"];
    const label = a.paused ? "Resume shared audio" : "Pause shared audio";
    attr(pause, "aria-label", label);
    attr(pause, "data-sd-tip", label);
    setIcon(pause, a.paused ? "play" : "pause");
  }
  const hint = HINTS[c.hint];
  show(refs.hint, !!hint && c.phase !== "idle");
  if (hint) text(refs["hint-text"], hint);
}

function writeLink(c) {
  const l = c.link ? shownLink(c.link) : null;
  const readout = l ? `${l.rtt} ms` : `${DASH} ms`;
  text(refs.rtt, readout);
  show(refs["link-dot"], !!l);
  attr(refs["link-dot"], "data-tone", l ? TIER[c.link.tier] : null);
  attr(refs.link, "aria-label", `Voice stats: ${l ? c.link.tier : "waiting for voice traffic"}, ${readout}`);
}

const fmt = {
  ms: (v) => `${Math.round(v)} ms`,
  pct: (v) => `${v.toFixed(1)}%`,
  kbps: (v) => `${v.toFixed(1)} kbps`,
};
function writeStats(c) {
  const l = c.link ? shownLink(c.link) : null;
  const rows = {
    peers: [String(inRoom(c) ? c.people.length + 1 : 0)],
    speakers: [String(c.people.filter((p) => p.speaking).length)],
    route: [l?.route ?? DASH],
    switches: [l ? String(l.switches) : DASH, l && TONES.switches(l.switches)],
    rttP50: [l ? fmt.ms(l.rttP50) : DASH],
    rttP95: [l ? fmt.ms(l.rttP95) : DASH],
    jitterP95: [l ? fmt.ms(l.jitterP95) : DASH],
    jitterBuf: [l ? fmt.ms(l.jitterBuf) : DASH],
    delivery: [l ? fmt.pct(l.delivery) : DASH, l && TONES.delivery(l.delivery)],
    loss: [l ? fmt.pct(l.loss) : DASH, l && TONES.loss(l.loss)],
    lateDrop: [l ? fmt.pct(l.lateDrop) : DASH, l && TONES.lateDrop(l.lateDrop)],
    fec: [l ? fmt.pct(l.fec) : DASH],
    plc: [l ? fmt.pct(l.plc) : DASH, l && TONES.plc(l.plc)],
    adaptive: [l?.adaptive ?? DASH],
    profile: [l?.profile ?? DASH],
    bitrate: [l ? `${fmt.kbps(l.kbpsIn)} / ${fmt.kbps(l.kbpsOut)}` : DASH],
    mic: [c.me.muted ? "closed" : "open"],
    spk: [c.me.deafened ? "closed" : "open"],
    overruns: [l ? String(l.overruns) : DASH],
    underruns: [l ? String(l.underruns) : DASH],
    echoDelay: [l ? fmt.ms(l.echoDelay) : DASH],
    echoRemoved: [l ? `${l.echoRemoved} dB` : DASH],
  };
  for (const el of document.querySelectorAll("[data-stat]")) {
    const [value, tone] = rows[el.dataset.stat];
    text(el, value);
    attr(el, "data-tone", tone ?? null);
  }
  text(refs.strip, `in ${l ? fmt.kbps(l.kbpsIn) : DASH} · out ${l ? fmt.kbps(l.kbpsOut) : DASH} · ${l ? fmt.ms(l.rtt) : `${DASH} ms`}`);
  show(refs.tier, !!l);
  if (l) {
    text(refs.tier, c.link.tier);
    attr(refs.tier, "data-tone", TIER[c.link.tier]);
  }
  show(refs["stats-empty"], !l);
  for (const section of document.querySelectorAll("[data-traffic]")) show(section, !!l);
}

function writePeople(c) {
  for (const slot of document.querySelectorAll("[data-slot]")) {
    const name = slot.dataset.slot;
    const here = c.kind === "dm" ? name === "dm" : name === c.place.name;
    const member = here && inRoom(c);
    const head = slot.querySelector(":scope > .sd-sidebar-link:not([data-person])");
    const rows = member ? roster(c) : gathered(c, name);
    if (name === "dm") show(slot, c.kind === "dm" && busyCall(c));
    else {
      attr(head, "data-in-call", here && busyCall(c));
      const count = slot.querySelector('[data-call="slot-count"]');
      const total = rows.length;
      show(count, total > 0);
      text(count, `${total}/${c.cap}`);
      attr(count, "data-tone", total >= c.cap ? "danger" : null);
      text(slot.querySelector('[data-call="slot-note"]'), total > 0 ? ` (voice channel, ${total >= c.cap ? "full, " : ""}${total} of ${c.cap} in the room)` : " (voice channel)");
    }
    if (name === "dm") text(slot.querySelector('[data-call="slot-name"]'), c.place.name);
    reconcile(slot, rows, () => clone("t-person"), writeRow, head);
  }
}

function writeRow(row, p) {
  row.dataset.person = p.key;
  attr(row, "data-sd-contextmenu", p.me || p.lobby ? null : "call-person");
  row.style.setProperty("--who", `var(--sd-${p.who})`);
  text(row.querySelector('[data-call="name"]'), p.me ? `${p.name} (You)` : p.name);
  const avatar = row.querySelector('[data-call="avatar"]');
  text(avatar, p.initials);
  attr(avatar, "data-tone", p.who);
  const flags = { ...p, volume: !p.localMuted && p.volume !== 100 };
  for (const mark of row.querySelectorAll("[data-mark]")) show(mark, !!flags[mark.dataset.mark]);
  const percent = `${p.volume}%`;
  text(row.querySelector('[data-call="volume"]'), percent);
  attr(row.querySelector('[data-mark="volume"]'), "aria-label", `Volume ${percent}`);
  attr(row, "data-speaking", p.speaking);
  show(row.querySelector('[data-call="level"]'), p.speaking);
}

function writeStage(c) {
  const tiles = inRoom(c) ? stageTiles(c) : [];
  show(refs.stage, tiles.length > 0);
  refs.stage.style.setProperty("--cols", String(Math.ceil(Math.sqrt(tiles.length)) || 1));
  attr(refs.stage, "data-has-screen", tiles.some((t) => t.kind === "screen"));
  reconcile(refs.stage, tiles, (t) => clone(`t-${t.kind}`), (node, t) => {
    text(node.querySelector('[data-call="label"]'), t.label);
    attr(node, "data-speaking", t.p.speaking);
    attr(node, "data-mirrored", t.p.me && t.kind === "camera");
    const avatar = node.querySelector('[data-call="avatar"]');
    if (avatar) {
      text(avatar, t.p.initials);
      attr(avatar, "data-tone", t.p.who);
    }
    const full = node.querySelector('[data-call="full"]');
    const on = document.fullscreenElement === node;
    const label = on ? "Exit full screen" : "Full screen";
    attr(full, "aria-label", label);
    attr(full, "data-sd-tip", label);
    setIcon(full, on ? "contract" : "expand");
  });
}

function writeBanners(c) {
  const inc = c.incoming;
  show(refs.incoming, !!inc);
  text(refs.announce, inc ? `${inc.from} is calling` : "");
  if (inc) {
    const who = CAST[idOf(inc.from)];
    text(refs["incoming-name"], inc.from);
    text(refs["incoming-avatar"], who.initials);
    attr(refs["incoming-avatar"], "data-tone", who.who);
    refs["incoming-name"].style.setProperty("--who", `var(--sd-${who.who})`);
    show(refs["incoming-note"], busyCall(c));
    text(refs.join, busyCall(c) ? "Switch" : "Join");
  }
  show(refs.notice, !!c.notice);
  if (c.notice) text(refs["notice-text"], c.notice);
  show(refs.missed, !!c.missed);
  if (c.missed) text(refs["missed-name"], c.missed.from);
}

function writeSettings(c) {
  for (const button of document.querySelectorAll("[data-mode]:not([data-for])")) attr(button, "aria-pressed", String(button.dataset.mode === c.me.mode));
  for (const field of document.querySelectorAll("[data-for]")) show(field, field.dataset.for === c.me.mode);
  const threshold = document.getElementById("call-threshold");
  if (Number(threshold.value) !== c.me.threshold) threshold.value = String(c.me.threshold);
  text(refs["threshold-readout"], `${c.me.threshold} dB`);
  for (const button of document.querySelectorAll("[data-sound]")) {
    show(button, c.sounds.includes(button.dataset.sound));
    attr(button, "aria-pressed", String(c.me.sound === button.dataset.sound));
  }
  show(refs["sounds-empty"], c.sounds.length === 0);
}

function writePersonMenu(c) {
  const p = c.people.find((x) => x.id === menuFor);
  if (!p) return;
  text(refs["person-name"], p.name);
  text(document.querySelector('[data-act="local-mute"] > span'), p.localMuted ? "Unmute locally" : "Mute locally");
  text(document.querySelector('[data-act="server-mute"] > span'), p.serverMuted ? "Unmute for channel" : "Mute for channel");
  const volume = document.getElementById("call-local-volume");
  if (Number(volume.value) !== p.volume) volume.value = String(p.volume);
  text(refs["person-volume"], `${p.volume}%`);
  show(refs["person-audio"], p.audio);
  const audio = document.getElementById("call-audio-volume");
  if (Number(audio.value) !== p.audioVolume) audio.value = String(p.audioVolume);
  text(refs["person-audio-volume"], `${p.audioVolume}%`);
}

function writeScene() {
  text(refs["scene-label"], sceneId ? SCENES[sceneId].label : "Custom");
  for (const item of refs["scene-menu"].querySelectorAll("[data-scene]")) attr(item, "aria-checked", String(item.dataset.scene === sceneId));
}

function sync() {
  writeDock(call);
  writeLink(call);
  writeStats(call);
  writePeople(call);
  writeStage(call);
  writeBanners(call);
  writeSettings(call);
  writePersonMenu(call);
  writeScene();
  watch("notice", call.notice, 8000, () => set({ notice: null }));
  const from = call.incoming?.from;
  watch("incoming", from, 60000, () => set({ incoming: null, missed: { from } }));
  if (reduced.matches) writeLevels(0.6);
}

const sceneOf = (state) => Object.keys(SCENES).find((id) => same(SCENES[id].make(), state)) ?? null;

let acting = false;
function set(patch) {
  merge(call, patch);
  if (acting || sceneId === null) {
    sceneId = sceneOf(call);
    if (sceneId) writeParam("scene", sceneId);
  }
  sync();
}

function reveal() {
  requestAnimationFrame(() => {
    if (call.phase === "idle") return;
    const slot = call.kind === "dm" ? "dm" : call.place.name;
    document.querySelector(`[data-slot="${slot}"]`)?.scrollIntoView({ block: "nearest", behavior: reduced.matches ? "auto" : "smooth" });
  });
}
function goLive(room) {
  set({ phase: "live", ...room });
  reveal();
}

function load(id) {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  for (const key of Object.keys(seen)) delete seen[key];
  retries = 0;
  menuFor = null;
  sceneId = id;
  call = SCENES[id].make();
  if (document.fullscreenElement) document.exitFullscreen();
  sync();
  reveal();
  SCENES[id].enter?.();
}

let voiceOn = false;
let voiceUntil = 0;
const simulate = (now) => {
  if (now > voiceUntil) {
    voiceOn = !voiceOn;
    voiceUntil = now + (voiceOn ? 900 + Math.random() * 2200 : 1200 + Math.random() * 2600);
  }
  return voiceOn ? 0.45 + Math.random() * 0.45 : Math.random() * 0.12;
};
function writeLevels(input) {
  const { me } = call;
  const db = -60 + 60 * input;
  transmitting = call.phase === "live" && !me.muted && !me.deafened && (me.mode === "ptt" ? me.held && !me.inField : db >= me.threshold);
  setLevel(refs["mic-level"], input);
  attr(refs["mic-level"], "data-tone", transmitting ? "success" : null);
  setLevel(refs["settings-level"], input);
  for (const row of document.querySelectorAll("[data-person]")) {
    const mine = row.dataset.person === "me";
    if (mine) attr(row, "data-speaking", transmitting);
    const meter = row.querySelector('[data-call="level"]');
    show(meter, row.hasAttribute("data-speaking"));
    if (row.hasAttribute("data-speaking")) setLevel(meter, reduced.matches ? 0.6 : 0.35 + Math.random() * 0.55);
  }
}

function rotate() {
  if (call.phase !== "live" || !call.link) return;
  const pool = call.people.filter((p) => !p.muted && !p.serverMuted);
  const chosen = new Set(pool.filter(() => Math.random() < 0.4).slice(0, 2).map((p) => p.id));
  if (call.people.every((p) => p.speaking === chosen.has(p.id))) return;
  set({ people: call.people.map((p) => ({ ...p, speaking: chosen.has(p.id) })) });
}

let tickTimer = 0;
let rotateTimer = 0;
function startTicks() {
  clearInterval(tickTimer);
  clearInterval(rotateTimer);
  if (reduced.matches) return;
  tickTimer = setInterval(() => writeLevels(simulate(performance.now())), 100);
  rotateTimer = setInterval(rotate, 2400);
}
const peerPatch = (id, patch) => ({ people: call.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
const idOf = (name) => Object.keys(CAST).find((id) => CAST[id].name === name);
const roomOf = (name) => (name === "greenhouse" ? { people: joined(), link: link() } : { people: [], link: null });
function startJoin(kind, place, room) {
  set({ ...IDLE(), phase: "joining", kind, place });
  later("join", 900, () => goLive(room));
}
function joinChannel(name) {
  if (call.phase === "joining") return toast(MESSAGES.already);
  if (call.kind === "channel" && call.place.name === name && inRoom(call)) return;
  startJoin("channel", { name, group: "Garden Club" }, roomOf(name));
}
function acceptCall() {
  const { from } = call.incoming;
  if (call.phase === "joining") return toast(MESSAGES.already);
  set({ incoming: null });
  startJoin("dm", { name: from, group: "Direct call" }, { people: [person(idOf(from), { speaking: true })], link: link() });
}
function retry() {
  const { place, reason } = call;
  set({ phase: "joining", reason: null });
  later("join", 900, () => {
    if (retries++ === 0) {
      set({ phase: "failed", reason });
      toast(MESSAGES.join, { tone: "warning" });
    } else goLive(roomOf(place.name));
  });
}
function playSound(id) {
  const playing = call.me.sound === id;
  set({ me: { sound: playing ? null : id } });
  if (playing) stop("sound");
  else later("sound", 2200, () => set({ me: { sound: null } }));
}

const ACT = {
  mic: () => set({ me: { muted: !call.me.muted } }),
  deafen: () => set({ me: { deafened: !call.me.deafened } }),
  camera: () => set({ me: { camera: !call.me.camera } }),
  screen: () => set({ me: { screen: !call.me.screen } }),
  leave: () => set(IDLE()),
  retry,
  dismiss: () => set(IDLE()),
  join: acceptCall,
  decline: () => set({ incoming: null }),
  "share-pause": () => set({ me: { audio: { paused: !call.me.audio.paused } } }),
  "share-stop": () => set({ me: { audio: null } }),
  "share-file": () => {
    document.getElementById("call-sounds").hidePopover();
    set({ me: { audio: { name: SHARED_FILE, paused: false } } });
  },
  "more-settings": (el, event) => {
    event.preventDefault();
    toast("Opens Settings, under Audio");
  },
  full: (el) => {
    const tile = el.closest(".sd-tile");
    if (document.fullscreenElement === tile) document.exitFullscreen();
    else tile.requestFullscreen?.();
  },
};

const ACTIONS = Object.keys(ACT).map((name) => `[data-call="${name}"]`).join(",");
const inField = (el) => !!el?.closest?.("textarea, input:not([type=range]), [contenteditable]");
function hold(on) {
  if (call.me.mode !== "ptt" || call.phase !== "live" || call.me.held === on) return;
  set({ me: { held: on, inField: on && inField(document.activeElement) } });
}

const sceneMenu = () => {
  let group = "";
  let html = "";
  for (const [id, s] of Object.entries(SCENES)) {
    if (s.group !== group) {
      group = s.group;
      html += `<div class="sd-menu-label" role="presentation">${group}</div>`;
    }
    html += `<button type="button" role="menuitemradio" aria-checked="false" data-scene="${id}">${s.label}${s.real ? "" : ' <span class="sd-menu-hint">Not in Whisper yet</span>'}</button>`;
  }
  return html;
};

function listen() {
  document.addEventListener("click", (event) => {
    if (!event.target.closest('.sd-call [aria-disabled="true"]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  document.addEventListener("click", (event) => {
    const target = event.target;
    acting = true;
    queueMicrotask(() => { acting = false; });
    const control = target.closest(ACTIONS);
    if (control) ACT[control.dataset.call](control, event);
    if (target.closest("a[data-person]")) event.preventDefault();
    const channel = target.closest("[data-join]");
    if (channel && !channel.closest("[data-sd-sorting]")) {
      event.preventDefault();
      joinChannel(channel.dataset.join);
    }
    const mode = target.closest("[data-mode]:not([data-for])");
    if (mode) set({ me: { mode: mode.dataset.mode } });
    const sound = target.closest("[data-sound]");
    if (sound) playSound(sound.dataset.sound);
    const item = target.closest("#call-person [data-act]");
    if (item) {
      const p = call.people.find((x) => x.id === menuFor);
      document.getElementById("call-person").hidePopover();
      if (item.dataset.act === "local-mute") set(peerPatch(p.id, { localMuted: !p.localMuted }));
      if (item.dataset.act === "server-mute") set(peerPatch(p.id, { serverMuted: !p.serverMuted, speaking: false }));
      if (item.dataset.act === "kick") {
        set({ people: call.people.filter((x) => x.id !== p.id) });
        toast(`${p.name} was removed from the group`);
      }
    }
    const choice = target.closest("[data-scene]");
    if (choice) {
      document.getElementById("call-scenes").hidePopover();
      writeParam("scene", choice.dataset.scene);
      load(choice.dataset.scene);
    }
    if (target.closest(".sd-tile a, .sd-call a[href='#']")) event.preventDefault();
  });
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (input.id === "call-threshold") set({ me: { threshold: Number(input.value) } });
    if (input.id === "call-local-volume") set(peerPatch(menuFor, { volume: Number(input.value) }));
    if (input.id === "call-audio-volume") set(peerPatch(menuFor, { audioVolume: Number(input.value) }));
  });
  document.addEventListener("fullscreenchange", sync);

  for (const type of ["contextmenu", "pointerdown"]) {
    document.addEventListener(type, (event) => {
      const row = event.target.closest?.("[data-person][data-sd-contextmenu]");
      if (!row) return;
      menuFor = row.dataset.person;
      writePersonMenu(call);
    }, true);
  }
  document.addEventListener("keydown", (event) => {
    if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
    const row = event.target.closest?.("[data-person][data-sd-contextmenu]");
    if (!row) return;
    menuFor = row.dataset.person;
    writePersonMenu(call);
  }, true);

  addEventListener("keydown", (event) => { if (event.code === "ControlLeft" && !event.repeat) hold(true); });
  addEventListener("keyup", (event) => { if (event.code === "ControlLeft") hold(false); });
  addEventListener("blur", () => hold(false));
  reduced.addEventListener("change", () => { startTicks(); sync(); });
  setInterval(() => {
    if (!reduced.matches) polls++;
    writeLink(call);
    writeStats(call);
  }, 1500);
}

/**
 * Wires the voice call into the page: the dock, stage, banners and people rows
 * that sit in the markup, and the status bar from #t-status. Call it once,
 * after the icons are swapped and init() has run.
 */
export function mountCall() {
  document.querySelector(".sd-shell").append(clone("t-status"));
  refs = Object.fromEntries([...document.querySelectorAll("[data-call]")].map((el) => [el.dataset.call, el]));
  for (const row of document.querySelectorAll("[data-slot] > .sd-sidebar-sub")) row.remove();
  refs["scene-menu"].innerHTML = sceneMenu();
  listen();
  const asked = readParam("scene");
  load(SCENES[asked] ? asked : "idle");
  startTicks();
}
