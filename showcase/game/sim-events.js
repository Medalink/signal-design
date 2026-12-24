export function createEventBus() {
  const listeners = new Map();

  function emit(event) {
    const typeList = listeners.get(event.type);
    if (typeList) {
      for (let i = 0; i < typeList.length; i++) typeList[i](event);
    }
    const anyList = listeners.get("*");
    if (anyList) {
      for (let i = 0; i < anyList.length; i++) anyList[i](event);
    }
  }

  function on(type, fn) {
    let list = listeners.get(type);
    if (!list) {
      list = [];
      listeners.set(type, list);
    }
    list.push(fn);
    return () => {
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    };
  }

  return { emit, on };
}

export function uid(ctx, prefix) {
  return prefix + "-" + ctx.nextId++;
}

export function pushEffect(ctx, kind, school, fromUnit, toUnit, duration) {
  ctx.state.effects.push({
    id: uid(ctx, "fx"),
    kind,
    school,
    fromId: fromUnit.id,
    toId: toUnit.id,
    fromX: fromUnit.x,
    fromY: fromUnit.y,
    toX: toUnit.x,
    toY: toUnit.y,
    start: ctx.state.time,
    end: ctx.state.time + duration,
  });
}

function formatTemplate(text, vars) {
  return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ""));
}

export function recordChat(ctx, channel, from, text) {
  ctx.bus.emit({ type: "chat", time: ctx.state.time, channel, from, text });
}

export function recordChatBatch(ctx, key, vars = {}) {
  const list = ctx.spec.chatTemplates[key];
  if (!list) return;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    recordChat(ctx, item.channel, formatTemplate(item.from, vars), formatTemplate(item.text, vars));
  }
}
