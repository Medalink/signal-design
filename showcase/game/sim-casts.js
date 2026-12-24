import { recordChatBatch } from "./sim-events.js";
import { advanceQuest } from "./sim-progression.js";

export function startCast(ctx, unit, castDef, onComplete) {
  const { state, unitMeta, bus } = ctx;
  const end = state.time + castDef.castTime;
  const cast = {
    name: castDef.name,
    icon: castDef.icon ?? 200,
    school: castDef.school ?? "physical",
    start: state.time,
    end,
    channel: !!castDef.channel,
    interruptible: !!castDef.interruptible,
    state: "casting",
  };
  unit.cast = cast;
  const meta = unitMeta.get(unit.id);
  if (meta) {
    meta.castFinish = onComplete;
    meta.channelTicksLeft = castDef.ticks ?? 0;
    meta.nextChannelTick = castDef.channel ? state.time + castDef.castTime / Math.max(1, castDef.ticks ?? 3) : Infinity;
  }
  bus.emit({ type: "cast", time: state.time, unit: unit.id, cast: { ...cast } });
}

export function interruptCast(ctx, source, target, abilityName) {
  if (!target.cast || !target.cast.interruptible || target.cast.state !== "casting") return false;
  const { state, unitMeta, bus } = ctx;
  target.cast.state = "interrupted";
  const meta = unitMeta.get(target.id);
  if (meta) meta.castFinish = null;
  bus.emit({ type: "cast", time: state.time, unit: target.id, cast: { ...target.cast } });
  bus.emit({ type: "interrupt", time: state.time, source: source.id, target: target.id, ability: abilityName });
  target.cast = null;
  advanceQuest(ctx, "q-interrupt", 1);
  recordChatBatch(ctx, "interrupt", { unit: source.name, ability: target.id === "boss" ? "Mourning Hymn" : "Dampened Choir" });
  return true;
}

export function findInterruptTarget(state) {
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.dead && e.cast && e.cast.interruptible && e.cast.state === "casting") return e;
  }
  return null;
}

export function stepCasts(ctx) {
  const { state, unitMeta, bus } = ctx;
  for (const unit of state.units.values()) {
    if (unit.dead || !unit.cast || unit.cast.state !== "casting") continue;
    const meta = unitMeta.get(unit.id);
    if (unit.cast.channel && meta && meta.channelTicksLeft > 0 && state.time >= meta.nextChannelTick) {
      meta.channelTicksLeft--;
      meta.nextChannelTick += (unit.cast.end - unit.cast.start) / 3;
      meta.channelFn?.();
    }
    if (state.time >= unit.cast.end) {
      unit.cast.state = "done";
      const done = { ...unit.cast };
      const fn = meta?.castFinish;
      if (meta) {
        meta.castFinish = null;
        meta.channelFn = null;
      }
      unit.cast = null;
      bus.emit({ type: "cast", time: state.time, unit: unit.id, cast: done });
      fn?.();
    }
  }
}
