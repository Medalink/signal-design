import { roles, severities } from "./defense-feed.js";

const turn = 2 * Math.PI;
function angle(id) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return (hash >>> 0) / 4294967296 * turn;
}

export function mountGraph(canvas, { onSelect, onFocus, paused = () => false }) {
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  const controller = new AbortController();
  const { signal } = controller;
  let width, height, radius, ink, duration, frame, last;
  let nodes = new Map();
  let links = [];
  let chips = [];
  let selected, cursor;
  let posture = "clear";
  const pulses = [];
  const activity = new Map();

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function theme() {
    const css = getComputedStyle(canvas);
    const token = (name) => css.getPropertyValue("--sd-" + name).trim();
    ink = Object.fromEntries(["fg", "fg-muted", "tone-0", "tone-3", "accent", ...Object.values(roles)].map((key) => [key, token(key)]));
    duration = parseFloat(token("motion-glow-flash"));
    ctx.font = "500 14px " + token("font-sans");
    layout();
  }
  function resize() {
    const scale = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    radius = Math.min(width * .42, height * .435);
    theme();
  }
  function layout() {
    const placed = [];
    for (const n of [...nodes.values()].sort((a, b) => a.angle - b.angle)) {
      const ring = n.kind === "external" ? 1 : n.kind === "sensor" ? .37 : .7;
      const r = radius * ring;
      const gap = Math.min(.4, 22 / Math.max(1, r));
      for (let i = 0; i < 12; i++) {
        const theta = n.angle + gap * i;
        n.x = Math.cos(theta) * r;
        n.y = Math.sin(theta) * r;
        if (!placed.some((p) => (p.x - n.x) ** 2 + (p.y - n.y) ** 2 < 400)) break;
      }
      placed.push(n);
    }
    chips = [];
    const priority = (n) => n.id === cursor ? Infinity : n.id === selected ? 1e9 : activity.get(n.id)?.count ?? 0;
    const sorted = placed.sort((a, b) => priority(b) - priority(a) || a.angle - b.angle);
    const labels = sorted.slice(0, width < 440 ? 7 : 15).sort((a, b) => a.angle - b.angle);
    for (const n of labels) {
      let label = n.label;
      const max = Math.min(146, width * .29);
      if (ctx.measureText(label).width > max) {
        label = label.slice(0, 24);
        while (label && ctx.measureText(label + "…").width > max) label = label.slice(0, -1);
        label += "…";
      }
      const w = Math.ceil(ctx.measureText(label).width) + 18;
      const side = n.x < 0 ? -1 : 1;
      const x = side * Math.min(width / 2 - w / 2 - 8, Math.abs(n.x) + w / 2 + 24);
      for (let i = 0; i < 25; i++) {
        const y = n.y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 29;
        if (Math.abs(y) > height / 2 - 15 || (Math.abs(x) < w / 2 + 38 && Math.abs(y) < 40)) continue;
        if (chips.some((c) => Math.abs(c.x - x) < (w + c.w) / 2 + 4 && Math.abs(c.y - y) < 29)) continue;
        if (sorted.some((p) => Math.abs(p.x - x) < w / 2 + 8 && Math.abs(p.y - y) < 20)) continue;
        chips.push({ n, label, x, y, w });
        break;
      }
    }
    schedule();
  }

  function line(x, y, u, v, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  function ring(r, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, turn);
    ctx.stroke();
  }
  function square(x, y, size, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }
  function grid(color) {
    const { fg } = ink;
    for (let x = 0; x < width / 2; x += 20) {
      for (let y = 0; y < height / 2; y += 20) {
        for (const sx of [-x, x]) for (const sy of [-y, y]) square(sx, sy, 1.25, fg, .15);
      }
    }
    line(-width / 2, 0, width / 2, 0, fg, .13);
    line(0, -height / 2, 0, height / 2, fg, .13);
    for (const r of [.37, .7, 1]) {
      ring(radius * r, fg, .23);
      ctx.setLineDash([2, 5]);
      ring(radius * r - 6, fg, .18);
      ctx.setLineDash([]);
    }
    for (let i = 0; i < 120; i++) {
      const x = Math.cos(i * turn / 120), y = Math.sin(i * turn / 120);
      const r = radius + (i % 5 ? 5 : 11);
      line(x * radius, y * radius, x * r, y * r, fg, i % 5 ? .22 : .55);
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const x = sx * (width / 2 - 12), y = sy * (height / 2 - 4);
      line(x, y, x - 14 * sx, y, fg, .42);
      line(x, y, x, y - 14 * sy, fg, .42);
    }
    const size = Math.min(32, radius * .2);
    ring(size + 8, color, .28);
    ring(size + 13, color, .12);
    const points = Array.from({ length: 6 }, (_, i) => [Math.sin(turn * i / 6) * size, Math.cos(turn * i / 6) * size]);
    for (const [i, p] of points.entries()) {
      line(...p, ...points[(i + 1) % 6], color);
      line(...p, ...points[(i + 2) % 6], color, .55);
      square(...p, 4, color);
    }
    square(0, 0, 10, color);
  }
  function draw(time) {
    frame = 0;
    if (paused() && last) time = last;
    last = time;
    const color = ink[roles[posture]];
    const tones = [color, ink.accent, ink.warning, ink.danger, ink.danger];
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    grid(color);
    for (const node of nodes.values()) {
      if (node.kind === "sensor") line(0, 0, node.x, node.y, color, .36);
    }
    for (const { from, to, state } of links) {
      const a = nodes.get(from), b = nodes.get(to);
      if (!a || !b) continue;
      const active = selected && (selected === from || selected === to);
      const stroke = state === "info" ? ink.fg : tones[severities.indexOf(state)];
      line(a.x, a.y, b.x, b.y, active ? ink.accent : stroke, active ? .9 : selected ? .08 : .24);
    }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      const a = nodes.get(p.from), b = nodes.get(p.to);
      const t = (time - p.start) / duration;
      if (reduced.matches || !a || !b || t >= 1) {
        pulses.splice(i, 1);
        continue;
      }
      line(a.x, a.y, b.x, b.y, tones[p.level], .8 * (1 - t));
      square(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 5, tones[p.level]);
    }
    let moving = pulses.length > 0;
    for (const n of nodes.values()) {
      const recent = activity.get(n.id);
      const strength = recent ? Math.max(0, 1 - (time - recent.at) / (duration * 4)) : 0;
      const active = recent?.times.findLastIndex((at) => time - at < duration * 4) ?? -1;
      const tone = tones[Math.max(severities.indexOf(n.state), active)];
      const marked = n.id === selected || n.id === cursor;
      if (strength && !reduced.matches) {
        moving = true;
        square(n.x, n.y, 30, tone, .12 * strength);
        square(n.x, n.y, 20, tone, .22 * strength);
      }
      square(n.x, n.y, 12, ink["tone-0"]);
      square(n.x, n.y, 8, marked ? ink.accent : tone);
      if (marked) {
        ctx.strokeStyle = n.id === cursor ? ink.fg : ink.accent;
        ctx.strokeRect(n.x - 9, n.y - 9, 18, 18);
      }
    }
    for (const { n, x, y } of chips) line(n.x, n.y, x, y, ink["fg-muted"], .64);
    for (const { n, x, y, w, label } of chips) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink["tone-3"];
      ctx.fillRect(x - w / 2, y - 12, w, 24);
      if (selected === n.id || cursor === n.id) {
        ctx.strokeStyle = selected === n.id ? ink.accent : ink.fg;
        ctx.strokeRect(x - w / 2, y - 12, w, 24);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = ink.fg;
      ctx.fillText(label, x, y);
    }
    ctx.restore();
    if (moving && !paused()) schedule();
  }

  function choose(id) {
    selected = id === selected ? null : id;
    onSelect(nodes.get(selected));
    layout();
  }
  canvas.addEventListener("click", (e) => {
    const x = e.offsetX - width / 2, y = e.offsetY - height / 2;
    const chip = chips.find((c) => Math.abs(c.x - x) < c.w / 2 && Math.abs(c.y - y) <= 13);
    const distance = (n) => Math.hypot(n.x - x, n.y - y);
    const nearest = [...nodes.values()].sort((a, b) => distance(a) - distance(b))[0];
    cursor = null;
    choose(chip?.n.id ?? (nearest && distance(nearest) <= 22 ? nearest.id : null));
  }, { signal });
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return choose(null);
    if (e.key === "Enter" && cursor) return choose(cursor);
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) || !nodes.size) return;
    e.preventDefault();
    const list = [...nodes.values()].sort((a, b) => a.angle - b.angle);
    const i = list.findIndex((n) => n.id === (cursor ?? selected));
    const step = ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1;
    cursor = list[(i + step + list.length) % list.length].id;
    onFocus(nodes.get(cursor).label);
    layout();
  }, { signal });
  canvas.addEventListener("blur", () => { cursor = null; layout(); }, { signal });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const themes = new MutationObserver(theme);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  scheme.addEventListener("change", theme, { signal });
  reduced.addEventListener("change", schedule, { signal });
  resize();

  return {
    setScene(scene) {
      nodes = new Map(scene.nodes.map((n) => [n.id, { ...n, angle: angle(n.id) }]));
      links = scene.links;
      selected = scene.selected;
      for (const id of activity.keys()) if (!nodes.has(id)) activity.delete(id);
      layout();
    },
    pulse(from, to, severity) {
      if (paused()) return;
      const start = performance.now();
      const level = severities.indexOf(severity);
      for (const id of [from, to]) {
        const entry = activity.get(id) ?? { count: 0, times: [] };
        entry.times[level] = entry.at = start;
        entry.count++;
        activity.set(id, entry);
      }
      if (!reduced.matches) {
        pulses.push({ from, to, level, start });
        if (pulses.length > 128) pulses.shift();
      }
      schedule();
    },
    setPosture(level) {
      if (posture !== level) {
        posture = level;
        schedule();
      }
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      themes.disconnect();
      controller.abort();
    },
  };
}
