/**
 * Who is talking, among the voice rows of one group. A group has one arbiter,
 * and the arbiter owns the state of each of its members; a mount holds only the
 * member it was given and reads `lit` and `held` from it.
 *
 * Each member's score rises over RISE seconds while its level is above TALK_ABOVE
 * and falls over FALL seconds otherwise. A member takes the floor when its score
 * passes TAKE, and takes it from the holder only by LEAD more than the holder's.
 * The holder lets go when its score falls under RELEASE, so a short "yeah" from
 * someone else shows their waveform but moves nothing, and about a second of
 * speech does. The holder's strength is its score over FULL; for AFTER of that
 * it keeps an afterglow that fades over AFTER_FADE seconds. Everything eases over
 * EASE seconds.
 *
 * `held` (the holder's strength alone) drives the row's highlight; `lit` (the
 * afterglow included) drives how far the others recede and the names. The
 * arbiter writes `data-sd-talker` on a member's host ("active" while it holds
 * the floor at ACTIVE of full strength or more, "recent" while a weaker hold or
 * its afterglow shows, absent otherwise) and fires a
 * bubbling `sd:talker` event, `detail.state` being the new state, when it changes.
 * It runs on the shared frame while anything in the group is sounding or settling,
 * whether or not a row is drawn, so reduced motion still marks the talker, and
 * counts real time up to STEP a frame (under RISE·ln(1/(1−TAKE)) ≈ 0.21 s so one
 * frame of sound cannot take the floor, and long enough to keep real time down to
 * 5 frames a second), so a slow frame rate does not stretch who is talking and a
 * stall or a gap counts for at most STEP.
 */
import { hear } from "./level.js";
import { schedule, stopIfIdle, talkers } from "./loop.js";
import { clamp } from "./paint.js";

const TALK_ABOVE = 0.16;
const RISE = 0.6;
const FALL = 2.5;
const TAKE = 0.3;
const LEAD = 0.12;
const RELEASE = 0.08;
const FULL = 0.45;
const AFTER = 0.4;
const AFTER_FADE = 4;
const EASE = 0.15;
const ACTIVE = 0.5;
const RECENT = 0.1;
const SETTLED = 0.002;
const STEP = 0.2;

class Member {
  constructor(host, level, group) {
    this.host = host;
    this.level = level;
    this.group = group;
    this.score = 0;
    this.after = 0;
    this.lit = 0;
    this.held = 0;
    this.state = "idle";
  }

  show(state) {
    if (state === this.state) return;
    this.state = state;
    if (state === "idle") this.host.removeAttribute("data-sd-talker");
    else this.host.setAttribute("data-sd-talker", state);
    this.host.dispatchEvent(new CustomEvent("sd:talker", { bubbles: true, detail: { state } }));
  }

  get settled() {
    return this.score < SETTLED && this.after * AFTER < SETTLED && this.lit < SETTLED && this.held < SETTLED;
  }
}

class Arbiter {
  constructor(key) {
    this.key = key;
    this.members = new Set();
    this.holder = null;
    this.run = (raw, elapsed) => this.step(Math.min(STEP, elapsed));
    this.wake = (level) => {
      if (level.peak > TALK_ABOVE && !talkers.has(this.run)) {
        talkers.add(this.run);
        schedule();
      }
    };
  }

  step(elapsed) {
    const now = performance.now();
    let best = null;
    let top = 0;
    let sounding = false;
    for (const member of this.members) {
      const on = hear(member.level, now) > TALK_ABOVE;
      if (on) sounding = true;
      member.score += ((on ? 1 : 0) - member.score) * (1 - Math.exp(-elapsed / (on ? RISE : FALL)));
      if (member.score > top) {
        top = member.score;
        best = member;
      }
    }
    const holder = this.holder;
    if (!holder) {
      if (top > TAKE) this.holder = best;
    } else if (best !== holder && top > TAKE && top > holder.score + LEAD) this.holder = best;
    else if (holder.score < RELEASE) this.holder = null;
    const ease = 1 - Math.exp(-elapsed / EASE);
    const fade = Math.exp(-elapsed / AFTER_FADE);
    let settled = !sounding && this.holder === null;
    for (const member of this.members) {
      const holds = member === this.holder;
      const held = holds ? clamp(member.score / FULL) : 0;
      member.after = holds ? 1 : member.after * fade;
      const glow = Math.max(held, AFTER * member.after);
      member.lit += (glow - member.lit) * ease;
      member.held += (held - member.held) * ease;
      member.show(held >= ACTIVE ? "active" : glow > RECENT ? "recent" : "idle");
      if (!member.settled) settled = false;
    }
    if (settled) {
      talkers.delete(this.run);
      stopIfIdle();
    }
  }
}

const groups = new Map();

/** Add `host`, whose history is `level`, to the group named `key`; returns its member. */
export function joinGroup(key, host, level) {
  let group = groups.get(key);
  if (!group) {
    group = new Arbiter(key);
    groups.set(key, group);
  }
  const member = new Member(host, level, group);
  group.members.add(member);
  level.wake = () => group.wake(level);
  return member;
}

/** Take a member out of its group, clearing its state; the last one out removes the group. */
export function leaveGroup(member) {
  const group = member.group;
  member.show("idle");
  member.level.wake = null;
  group.members.delete(member);
  if (group.holder === member) group.holder = null;
  if (!group.members.size) {
    talkers.delete(group.run);
    groups.delete(group.key);
    stopIfIdle();
  }
}
