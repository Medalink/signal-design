import { LINK_TIERS as TIERS, decorLevel, decorQuality, linkEase, linkLoad, linkQuality, linkTier, toast } from "../src/js/index.js";
import { CAST, IDLE, ME, SCENES, SHARED_FILE, TOUR, joined, link, person } from "./call-scenes.js";
import { Speaker } from "./speech.js";
import { attr, merge, prop, readParam, same, sceneMenu, setIcon, show, text, writeParam } from "./mock.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const MESSAGES = {
  already: "A voice call is already being joined.",
  join: "Could not join the voice channel.",
};
const HINTS = {
  "echo-off": "Echo cancellation is off. Use headphones.",
  "no-processing": "Use headphones. No echo cancellation yet.",
  "no-audio": "Voice audio is not in this build yet. You can join a channel or call, but nobody can hear or be heard.",
};
const FIELD_NOTE = "Push to talk is held in a text field. Click outside the message box to transmit.";

let sceneId = "idle";
let sceneBase = "idle";
let call = SCENES.idle.make();
let refs;
let transmitting = false;
let menuFor = null;
let retries = 0;
let polls = 0;

const timers = new Map();
const stop = (key) => { clearTimeout(timers.get(key)); timers.delete(key); };
function scaleOf(values, span) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(0, span - (hi - lo)) / 2;
  const floor = Math.max(0, lo - pad);
  return [floor, Math.max(hi + pad, floor + span)];
}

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
const TIER_TONE = ["success", "success", "warning", "danger", "danger"];
const GATE = { joining: "Available once connected", reconnecting: "Available once reconnected", failed: "Available once the call is back", ended: "You are no longer in this call" };
const KEY = "Ctrl";

function statusOf(c) {
  const { me } = c;
  if (c.phase === "failed") return { text: c.reason.text, tone: "danger", action: c.reason.retryable ? "retry" : null };
  if (c.phase === "reconnecting") return { text: `Reconnecting, attempt ${c.attempt}` };
  if (c.phase === "joining") return { text: "Connecting" };
  if (c.phase === "ended") return { text: `You were removed from ${c.reason.from}.`, action: "dismiss" };
  if (me.mode === "ptt" && me.held && me.inField) return { text: FIELD_NOTE };
  return null;
}

const micTip = ({ me }) => (me.muted ? "Unmute" : me.mode === "ptt" ? `Mute · hold ${KEY} to talk` : "Mute");

const CONTROLS = {
  mic: (c) => ({ icon: c.me.muted ? "mic-off" : "mic", pressed: c.me.muted, tone: c.me.muted ? "danger" : null, tip: micTip(c) }),
  deafen: (c) => ({ icon: c.me.deafened ? "headphones-off" : "headphones", pressed: c.me.deafened, tone: c.me.deafened ? "danger" : null, tip: c.me.deafened ? "Undeafen" : "Deafen" }),
  camera: (c) => ({ pressed: c.me.camera, tone: c.me.camera ? "pending" : null, tip: c.me.camera ? "Turn off camera" : "Turn on camera", needsPeer: `Turn on camera once ${c.place.name} joins` }),
  screen: (c) => ({ pressed: c.me.screen, tone: c.me.screen ? "pending" : null, tip: c.me.screen ? "Stop sharing" : "Share screen", needsPeer: `Share screen once ${c.place.name} joins` }),
  sounds: (c) => ({ tone: c.me.sound || c.me.audio ? "pending" : null, tip: "Sounds" }),
  settings: () => ({ tip: "Voice settings" }),
  leave: () => ({ tone: "danger", tip: "Leave call", always: true }),
};

const over = (warn, danger) => (v) => (v >= danger ? "danger" : v >= warn ? "warning" : null);
const TONES = {
  switches: over(8, 20), rttP95: over(200, 350), jitterP95: over(40, 80), loss: over(1, 3), lateDrop: over(1.5, 4), plc: over(1.5, 4),
  delivery: (v) => (v >= 99 ? "success" : v >= 95 ? "warning" : "danger"),
};

const wobble = (v, spread, k, n) => (reduced.matches ? v : v + (0.6 * Math.sin(n * 0.8 + k) + 0.4 * Math.sin(n * 0.23 + 2.1 * k)) * spread);
function shownLink(l, n = polls) {
  const w = (key, spread, k) => wobble(l[key], spread, k, n);
  return {
    ...l,
    rtt: Math.round(w("rtt", l.rtt * 0.05, 1)), rttP50: Math.round(w("rttP50", l.rttP50 * 0.04, 2)), rttP95: Math.round(w("rttP95", l.rttP95 * 0.04, 3)),
    kbpsIn: w("kbpsIn", 0.7, 4), kbpsOut: w("kbpsOut", 0.7, 5), jitterP95: w("jitterP95", 0.6, 6),
    delivery: Math.min(100, w("delivery", 0.15, 7)), loss: Math.max(0, w("loss", l.loss * 0.08, 8)),
    lateDrop: Math.max(0, w("lateDrop", l.lateDrop * 0.08, 9)), plc: Math.max(0, w("plc", l.plc * 0.08, 10)),
  };
}

const SAMPLES = 60;
const TRENDS = ["kbpsIn", "kbpsOut", "rtt", "rttP95", "jitterP95", "loss"];
let series = null;
const seedSeries = (link) => Object.fromEntries(TRENDS.map((key) => [key, Array.from({ length: SAMPLES }, (_, i) => shownLink(link, polls - SAMPLES + 1 + i)[key])]));
function sample() {
  if (!series || !call.link) return;
  const l = shownLink(call.link);
  for (const key of TRENDS) series[key] = [...series[key].slice(1), l[key]];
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
    text(refs["status-text"], status.text);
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

let felt = null;
function feel(l, seconds) {
  const goal = linkQuality(l);
  const u = felt && !reduced.matches ? linkEase(felt.u, goal, seconds) : goal;
  felt = { u, tier: linkTier(u, felt?.tier) };
}

const EMBERS = { density: [0.3, 1.2], tempo: [0.45, 1.1] };
function writeEmbers(l) {
  if (l) {
    const x = linkLoad(l.kbpsIn + l.kbpsOut);
    attr(refs.dock, "data-sd-decor-density", (EMBERS.density[0] + EMBERS.density[1] * x).toFixed(2));
    attr(refs.dock, "data-sd-decor-tempo", (EMBERS.tempo[0] + EMBERS.tempo[1] * x).toFixed(2));
    prop(refs.dock, "--call-link", felt.u.toFixed(2));
  }
  attr(refs.dock, "data-sd-decor", l ? "embers" : null);
}

function writeLink(c, seconds = 0) {
  const l = c.link && inRoom(c) ? shownLink(c.link) : null;
  if (l) feel(l, seconds);
  else felt = null;
  const readout = l ? `${l.rtt} ms` : `${DASH} ms`;
  text(refs.rtt, readout);
  show(refs["link-dot"], !!l);
  attr(refs.link, "aria-label", `Voice stats: ${l ? TIERS[felt.tier] : "waiting for voice traffic"}, ${readout}`);
  text(refs["link-label"], !l ? "None" : c.tour == null ? TIERS[felt.tier] : `${TOUR[c.tour].name} bandwidth, ${TIERS[TOUR[c.tour].tier]}`);
  writeEmbers(l);
}

const fmt = {
  ms: (v) => `${Math.round(v)} ms`,
  pct: (v) => `${v.toFixed(1)}%`,
  kbps: (v) => `${v.toFixed(1)} kbps`,
};
const TUNE = {
  rttP95: { read: (l) => l.rttP95, show: fmt.ms, write: (v) => ({ rttP95: v, rtt: Math.round(v * 0.72), rttP50: Math.round(v * 0.7) }) },
  jitterP95: { read: (l) => l.jitterP95, show: fmt.ms, write: (v) => ({ jitterP95: v }) },
  loss: { read: (l) => l.loss, show: fmt.pct, write: (v, l) => ({ loss: v, delivery: 100 - v - l.lateDrop }) },
  kbps: { read: (l) => l.kbpsIn + l.kbpsOut, show: fmt.kbps, write: (v) => ({ kbpsIn: v / 2, kbpsOut: v / 2 }) },
};
function writeTune(c) {
  for (const input of document.querySelectorAll("[data-tune]")) {
    const { read, show: format } = TUNE[input.dataset.tune];
    input.disabled = !c.link;
    if (!c.link) continue;
    const value = read(c.link);
    if (Number(input.value) !== value) input.value = String(value);
    text(document.querySelector(`[data-tune-readout="${input.dataset.tune}"]`), format(value));
  }
}

function writeCells(el, on, total) {
  while (el.children.length < total) el.append(document.createElement("i"));
  while (el.children.length > total) el.lastElementChild.remove();
  [...el.children].forEach((cell, i) => attr(cell, "data-on", i < on));
  attr(el, "data-tone", on >= total ? "danger" : null);
}

function writeStats(c) {
  const l = c.link ? shownLink(c.link) : null;
  series = l ? (series ?? seedSeries(c.link)) : null;
  const peers = inRoom(c) ? c.people.length + 1 : 0;
  const rows = {
    peers: [`${peers} of ${c.cap}`],
    mic: [c.me.muted ? "closed" : "open"],
    spk: [c.me.deafened ? "closed" : "open"],
    ...(l && {
      kbpsIn: [l.kbpsIn.toFixed(1)], kbpsOut: [l.kbpsOut.toFixed(1)], rtt: [String(l.rtt)],
      rttP95: [fmt.ms(l.rttP95), TONES.rttP95(l.rttP95)], jitterP95: [fmt.ms(l.jitterP95), TONES.jitterP95(l.jitterP95)], loss: [fmt.pct(l.loss), TONES.loss(l.loss)],
      delivery: [fmt.pct(l.delivery), TONES.delivery(l.delivery)],
      route: [l.route], switches: [String(l.switches), TONES.switches(l.switches)], profile: [l.profile], adaptive: [l.adaptive],
      rttP50: [fmt.ms(l.rttP50)], jitterBuf: [fmt.ms(l.jitterBuf)], lateDrop: [fmt.pct(l.lateDrop), TONES.lateDrop(l.lateDrop)],
      fec: [fmt.pct(l.fec)], plc: [fmt.pct(l.plc), TONES.plc(l.plc)],
      echoDelay: [fmt.ms(l.echoDelay)], echoRemoved: [`${l.echoRemoved} dB`], overruns: [String(l.overruns)], underruns: [String(l.underruns)],
    }),
  };
  for (const el of document.querySelectorAll("[data-stat]")) {
    const [value, tone] = rows[el.dataset.stat] ?? [];
    if (value === undefined) continue;
    text(el, value);
    attr(el, "data-tone", tone ?? null);
  }
  for (const spark of document.querySelectorAll("[data-spark]")) {
    const key = spark.dataset.spark;
    attr(spark, "data-values", series ? series[key].map((v) => v.toFixed(2)).join(" ") : null);
    if (series && spark.dataset.span) {
      const [lo, hi] = scaleOf(series[key], Number(spark.dataset.span));
      attr(spark, "data-min", lo.toFixed(2));
      attr(spark, "data-max", hi.toFixed(2));
    }
    attr(spark, "data-tone", rows[key]?.[1]);
  }
  if (l) {
    prop(refs["delivery-bar"], "--value", l.delivery.toFixed(1));
    attr(refs["delivery-bar"], "data-tone", TONES.delivery(l.delivery));
  }
  writeCells(refs["peer-cells"], peers, c.cap);
  show(refs.tier, !!felt);
  if (felt) {
    text(refs.tier, TIERS[felt.tier]);
    attr(refs.tier, "data-tone", TIER_TONE[felt.tier]);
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

export const callPlace = () => (inRoom(call) ? { kind: call.kind, name: call.place.name } : null);

let placed = "";
function announcePlace() {
  const place = callPlace();
  const key = place ? `${place.kind}:${place.name}` : "";
  if (key === placed) return;
  placed = key;
  document.dispatchEvent(new CustomEvent("call-place"));
}

function sync() {
  writeDock(call);
  writeLink(call);
  writeStats(call);
  writeTune(call);
  writePeople(call);
  writeStage(call);
  writeBanners(call);
  writeSettings(call);
  writePersonMenu(call);
  writeScene();
  announcePlace();
  watch("notice", call.notice, 8000, () => set({ notice: null }));
  const from = call.incoming?.from;
  watch("incoming", from, 60000, () => set({ incoming: null, missed: { from } }));
  writeLevels();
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
  heard.clear();
  tourNext = performance.now() + TOUR_STOP_MS;
  felt = null;
  series = null;
  retries = 0;
  menuFor = null;
  sceneId = id;
  sceneBase = id;
  call = SCENES[id].make();
  if (document.fullscreenElement) document.exitFullscreen();
  sync();
  reveal();
  if (SCENES[id].warn) toast(SCENES[id].warn, { tone: "warning" });
}

const between = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (list) => list[Math.floor(Math.random() * list.length)] ?? null;
const TURN_MS = [1500, 5000];
const PAUSE_MS = [400, 1800];
const LULL_MS = [3000, 6000];
const LULL_ODDS = 0.2;
const ASIDE_ODDS = 0.15;
const ASIDE_AFTER_MS = [600, 1200];
const ASIDE_MS = [350, 700];
const turn = { who: null, until: 0, last: null, aside: null, asideFrom: 0, asideUntil: 0 };
function converse(now) {
  if (call.phase !== "live" || !call.link) return;
  if (now >= turn.until) {
    if (turn.who) {
      turn.last = turn.who;
      turn.who = null;
      turn.aside = null;
      turn.until = now + between(...(Math.random() < LULL_ODDS ? LULL_MS : PAUSE_MS));
    } else {
      const { me } = call;
      const voices = call.people.filter((p) => !p.muted && !p.serverMuted).map((p) => p.id);
      if (!me.muted && !me.deafened && me.mode !== "ptt") voices.push("me");
      const others = voices.filter((id) => id !== turn.last);
      turn.who = pick(others.length ? others : voices);
      turn.until = now + between(...TURN_MS);
      turn.aside = Math.random() < ASIDE_ODDS ? pick(voices.filter((id) => id !== turn.who && id !== "me")) : null;
      turn.asideFrom = now + between(...ASIDE_AFTER_MS);
      turn.asideUntil = turn.asideFrom + between(...ASIDE_MS);
    }
  }
  const talking = (p) => !p.muted && !p.serverMuted && (p.id === turn.who || (p.id === turn.aside && now >= turn.asideFrom && now < turn.asideUntil));
  if (call.people.every((p) => p.speaking === talking(p))) return;
  set({ people: call.people.map((p) => ({ ...p, speaking: talking(p) })) });
}
const TOUR_STOP_MS = 5000;
let tourNext = 0;
function tour(now) {
  if (call.tour == null || now < tourNext) return;
  tourNext = now + TOUR_STOP_MS;
  const at = (call.tour + 1) % TOUR.length;
  set({ tour: at, link: TOUR[at].link });
}
const simulate = () => (turn.who === "me" ? between(0.45, 0.9) : between(0, 0.12));

const HOLD_MS = 300;
const heard = new Map();
function writeSpeaking(now) {
  for (const row of document.querySelectorAll("[data-person]")) {
    const key = row.dataset.person;
    if (key === "me" ? transmitting : call.people.some((p) => p.id === key && p.speaking)) heard.set(key, now);
    const speaking = now - (heard.get(key) ?? -Infinity) <= (reduced.matches ? 0 : HOLD_MS);
    attr(row, "data-speaking", speaking);
  }
}

const VOICE_STEP = 1 / 120;
const MAX_FRAME_SECONDS = 0.05;
const voices = new Map();
function voiceOf(key) {
  if (!voices.has(key)) voices.set(key, Object.assign(new Speaker(), { gain: between(0.55, 1) }));
  return voices.get(key);
}
const micClosed = (key) => {
  const p = key === "me" ? call.me : call.people.find((x) => x.id === key);
  return !p || p.muted || p.serverMuted;
};
function linkOf(key) {
  if (!felt) return null;
  return Math.max(felt.u, call.people.find((p) => p.id === key)?.quality ?? 0);
}
const DROP_ODDS = [0, 0.004, 0.03, 0.1, 0.22];
const REPAIR_ODDS = [0.002, 0.03, 0.1, 0.16, 0.2];
const FATE_MS = { heard: [100, 100], repaired: [60, 180], dropped: [80, 320] };
const along = (table, u) => {
  const at = Math.min(table.length - 2, Math.floor(u));
  return table[at] + (table[at + 1] - table[at]) * (u - at);
};
const fates = new Map();
function fateOf(key, u, talking, now) {
  const held = fates.get(key);
  if (held && now < held.until) return held.fate;
  const roll = Math.random();
  const drop = talking && u !== null ? along(DROP_ODDS, u) : 0;
  const repair = talking && u !== null ? along(REPAIR_ODDS, u) : 0;
  const fate = roll < drop ? "dropped" : roll < drop + repair ? "repaired" : "heard";
  fates.set(key, { fate, until: now + between(...FATE_MS[fate]) });
  return fate;
}
let voiceFrame = 0;
let voiceLast = 0;
let voiceClock = 0;
function feedVoices(now) {
  voiceClock += Math.min(MAX_FRAME_SECONDS, (now - voiceLast) / 1000);
  voiceLast = now;
  const rows = [...document.querySelectorAll("[data-person]")].filter((row) => !micClosed(row.dataset.person));
  const heardAs = new Map();
  for (const row of rows) {
    const key = row.dataset.person;
    const u = linkOf(key);
    if (!heardAs.has(key)) heardAs.set(key, fateOf(key, u, row.hasAttribute("data-speaking"), now));
    decorQuality(row, u, heardAs.get(key));
  }
  for (; voiceClock >= VOICE_STEP; voiceClock -= VOICE_STEP) {
    const peaks = new Map();
    for (const row of rows) {
      const key = row.dataset.person;
      if (!peaks.has(key)) {
        const voice = voiceOf(key);
        const talking = row.hasAttribute("data-speaking");
        if (talking && !voice.talking) voice.speak();
        voice.talking = talking;
        peaks.set(key, voice.step(VOICE_STEP));
      }
      const peak = heardAs.get(key) === "dropped" ? 0 : peaks.get(key);
      decorLevel(row, peak, peak * between(0.5, 0.64));
    }
  }
  voiceFrame = requestAnimationFrame(feedVoices);
}

let input = 0;
function writeLevels() {
  const { me } = call;
  const level = reduced.matches ? 0.6 : input;
  const db = -60 + 60 * level;
  transmitting = call.phase === "live" && !me.muted && !me.deafened && (me.mode === "ptt" ? me.held && !me.inField : db >= me.threshold);
  setLevel(refs["settings-level"], level);
  writeSpeaking(performance.now());
}

const TICK_SECONDS = 0.1;
let tickTimer = 0;
function startTicks() {
  clearInterval(tickTimer);
  cancelAnimationFrame(voiceFrame);
  if (reduced.matches) return;
  voiceFrame = requestAnimationFrame(feedVoices);
  tickTimer = setInterval(() => {
    converse(performance.now());
    tour(performance.now());
    input = simulate();
    writeLevels();
    writeLink(call, TICK_SECONDS);
  }, TICK_SECONDS * 1000);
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
  "link-follow": () => set({ link: SCENES[sceneBase].make().link }),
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
  full: async (el) => {
    const tile = el.closest(".sd-tile");
    const unavailable = () => toast("Full screen is unavailable here", { tone: "warning" });
    if (!tile || !document.fullscreenEnabled) return unavailable();
    try {
      if (document.fullscreenElement === tile) await document.exitFullscreen();
      else await tile.requestFullscreen();
    } catch {
      unavailable();
    }
  },
};

const ACTIONS = Object.keys(ACT).map((name) => `[data-call="${name}"]`).join(",");
const inField = (el) => !!el?.closest?.("textarea, input:not([type=range]), [contenteditable]");
function hold(on) {
  if (call.me.mode !== "ptt" || call.phase !== "live" || call.me.held === on) return;
  set({ me: { held: on, inField: on && inField(document.activeElement) } });
}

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
    if (input.dataset.tune) set({ link: TUNE[input.dataset.tune].write(Number(input.value), call.link) });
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
    if (!reduced.matches) {
      polls++;
      sample();
    }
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
  refs["scene-menu"].innerHTML = sceneMenu(SCENES, "scene");
  listen();
  const asked = readParam("scene");
  load(SCENES[asked] ? asked : "idle");
  startTicks();
}
