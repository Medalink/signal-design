import { merge } from "./mock.js";

export const CAST = {
  mara: { name: "Mara", initials: "MA", who: "pending" },
  felix: { name: "Felix", initials: "FE", who: "accent" },
  ines: { name: "Ines", initials: "IN", who: "extra" },
  hugo: { name: "Hugo", initials: "HU", who: "accent" },
  rosa: { name: "Rosa", initials: "RO", who: "warning" },
  theo: { name: "Theo", initials: "TH", who: "success" },
  lena: { name: "Lena", initials: "LE", who: "pending" },
};
export const ME = { key: "me", me: true, name: "Dana", initials: "DA", who: "success" };
export const SHARED_FILE = "evening-mix.mp3";
const SOUNDS = ["applause", "doorbell", "rimshot", "trowel"];
const MIC_LOST = "Your microphone stopped working. Whisper switched to another device if one was available. You can pick one in Settings, under Audio.";

export const person = (id, over = {}) => ({
  id, ...CAST[id],
  speaking: false, muted: false, deafened: false, serverMuted: false, camera: false, screen: false, audio: false,
  localMuted: false, volume: 100, audioVolume: 100, quality: 0, ...over,
});
export const link = (over = {}) => ({
  rtt: 42, kbpsIn: 24.1, kbpsOut: 23.8, route: "P2P mesh", switches: 1,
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
export const IDLE = () => ({
  phase: "idle", kind: "channel", place: { name: "greenhouse", group: "Garden Club" }, people: [], link: null, attempt: 0, reason: null, hint: null, notice: null, lobby: LOBBY(),
  me: { camera: false, screen: false, audio: null, sound: null, held: false, inField: false },
});

const scene = (group, label, patch, { real = true, warn } = {}) => ({ group, label, real, warn, make: () => merge(base(), patch()) });
export const joined = () => LOBBY().greenhouse.map((id) => person(id, { speaking: id === "mara" }));
const dmWith = (over, people) => ({ kind: "dm", place: { name: "Ines", group: "Direct call" }, people, ...over });

const good = { rtt: 78, kbpsIn: 20.2, kbpsOut: 19.6, switches: 3, rttP50: 72, rttP95: 100, jitterP95: 18, jitterBuf: 60, delivery: 98.4, loss: 1.2, lateDrop: 0.6, fec: 1.8, plc: 1.0 };
const constrained = { rtt: 130, kbpsIn: 14.6, kbpsOut: 13.9, route: "Relay", switches: 9, rttP50: 120, rttP95: 170, jitterP95: 24, jitterBuf: 80, delivery: 96, loss: 2.5, lateDrop: 1.5, fec: 2.4, plc: 2.0, adaptive: "Tier 3", profile: "Opus, 20 kbps" };
const degraded = { rtt: 205, kbpsIn: 11.2, kbpsOut: 10.4, route: "Relay", switches: 22, rttP50: 190, rttP95: 260, jitterP95: 56, jitterBuf: 120, delivery: 93, loss: 4.2, lateDrop: 2.8, fec: 3.8, plc: 5.2, adaptive: "Tier 4", profile: "Opus, 12 kbps", echoDelay: 61, echoRemoved: 14, overruns: 3, underruns: 5 };
const emergency = { rtt: 420, kbpsIn: 5.1, kbpsOut: 4.2, route: "Relay", switches: 41, rttP50: 390, rttP95: 640, jitterP95: 120, jitterBuf: 200, delivery: 84, loss: 9, lateDrop: 7, fec: 5.5, plc: 9.5, adaptive: "Tier 5", profile: "Opus, 6 kbps", echoDelay: 88, echoRemoved: 9, overruns: 8, underruns: 14 };

const BANDWIDTHS = [["Low", 5], ["Medium", 14], ["Heavy", 40], ["Extreme", 96]];
const QUALITIES = [{}, good, constrained, degraded, emergency].map((vitals, tier) => ({ vitals, tier }));
export const TOUR = BANDWIDTHS.flatMap(([name, kbps], at) =>
  (at % 2 ? QUALITIES.toReversed() : QUALITIES).map(({ vitals, tier }) => ({ name, tier, link: link({ ...vitals, kbpsIn: kbps / 2, kbpsOut: kbps / 2 }) })),
);

export const SCENES = {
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
  tour: scene("Link", "Tour of bandwidth and quality", () => ({ tour: 0, link: TOUR[0].link })),
  "peer-link": scene("Link", "One person's link is bad", () => ({
    people: [person("mara", { speaking: true }), person("felix", { muted: true }), person("hugo", { quality: 1.8 }), person("rosa", { quality: 3.4 })],
  })),
  constrained: scene("Link", "Constrained link", () => ({ link: link(constrained) })),
  degraded: scene("Link", "Degraded link", () => ({ link: link(degraded) })),
  emergency: scene("Link", "Emergency link", () => ({ link: link(emergency) })),
  waiting: scene("Link", "No voice traffic yet", () => ({ link: null, people: [person("mara"), person("felix", { muted: true }), person("hugo")] })),
  reconnecting: scene("Link", "Reconnecting", () => ({ phase: "reconnecting", attempt: 2, link: null }), { real: false }),
  failed: scene("Link", "Call dropped", () => ({ phase: "failed", reason: { text: "The call dropped unexpectedly.", retryable: true }, people: [], link: null }), { real: false }),
  removed: scene("Link", "Removed from the channel", () => ({ phase: "ended", reason: { from: "greenhouse" }, people: [], link: null }), { real: false }),
  "mic-lost": scene("Link", "Microphone stopped", () => ({}), { warn: MIC_LOST }),
  "echo-off": scene("Link", "Echo cancellation off", () => ({ hint: "echo-off" })),
  "no-audio": scene("Link", "Voice audio not in this build", () => ({ hint: "no-audio", link: null })),
  incoming: scene("Direct calls", "Ines is calling", () => ({ ...IDLE(), incoming: { from: "Ines" } })),
  "incoming-busy": scene("Direct calls", "Ines is calling while you are in a call", () => ({ incoming: { from: "Ines" } })),
  "dm-waiting": scene("Direct calls", "Direct call, Ines has not joined", () => dmWith({ link: null }, [])),
  dm: scene("Direct calls", "Direct call with Ines", () => dmWith({}, [person("ines", { speaking: true })])),
  missed: scene("Direct calls", "Missed call", () => ({ ...IDLE(), missed: { from: "Ines" } })),
};
