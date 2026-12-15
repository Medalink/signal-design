const ARCH_HALF_SPAN = 299.2239;
const ARCH_HEIGHT = 625.0925;
const BLOCK = 150;
const CAMERA = { distance: 1750, height: 150 };

function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function archPoint(x) {
  return 693.8597 - 68.7672 * Math.cosh(0.0100333 * x);
}

function buildScene() {
  const random = seeded(2003);
  const nodes = [];
  const links = [];
  const byKey = new Map();

  const node = (x, y, z, key) => {
    if (key && byKey.has(key)) return byKey.get(key);
    const index = nodes.push({ x, y, z, links: [] }) - 1;
    if (key) byKey.set(key, index);
    return index;
  };
  const link = (a, b, kind) => {
    const index = links.push({ a, b, kind }) - 1;
    nodes[a].links.push(index);
    nodes[b].links.push(index);
  };

  const ground = (column, row) => node(column * BLOCK, 0, row * BLOCK, column + "," + row);
  const kept = new Set();
  for (let row = -5; row <= 12; row++) {
    for (let column = -13; column <= 13; column++) {
      const atFoot = row === 0 && Math.abs(column) === 2;
      if (atFoot || random() < 0.62) kept.add(column + "," + row);
    }
  }
  for (const key of kept) {
    const [column, row] = key.split(",").map(Number);
    if (kept.has(column + 1 + "," + row)) link(ground(column, row), ground(column + 1, row), "street");
    if (kept.has(column + "," + (row + 1))) link(ground(column, row), ground(column, row + 1), "street");
  }

  const steps = 26;
  const samples = [];
  let length = 0;
  for (let i = 0; i <= 600; i++) {
    const x = -ARCH_HALF_SPAN + (i / 600) * ARCH_HALF_SPAN * 2;
    const y = archPoint(x);
    if (i) length += Math.hypot(x - samples[i - 1].x, y - samples[i - 1].y);
    samples.push({ x, y, length });
  }
  let cursor = 0;
  let before = null;
  for (let step = 0; step <= steps; step++) {
    const target = (step / steps) * length;
    while (samples[cursor + 1] && samples[cursor + 1].length < target) cursor++;
    const { x, y } = samples[Math.min(cursor + 1, samples.length - 1)];
    const slope = -0.6899666 * Math.sinh(0.0100333 * x);
    const normal = Math.hypot(1, slope);
    const half = 46 - 30 * (y / ARCH_HEIGHT);
    const outer = node(x - (slope / normal) * half, Math.max(0, y + half / normal), 0);
    const inner = node(x + (slope / normal) * half, Math.max(0, y - half / normal), 0);
    link(outer, inner, "arch");
    if (before) {
      link(before.outer, outer, "arch");
      link(before.inner, inner, "arch");
      link(step % 2 ? before.outer : before.inner, step % 2 ? inner : outer, "arch");
    }
    before = { outer, inner };
    if (step === 0) link(inner, ground(-2, 0), "arch");
    if (step === steps) link(inner, ground(2, 0), "arch");
  }

  const tops = [];
  for (const key of kept) {
    const [column, row] = key.split(",").map(Number);
    const behind = row >= 3 && row <= 9 && Math.abs(column) <= 11;
    if (!behind || random() > 0.34) continue;
    const downtown = 1 - Math.min(1, Math.abs(column) / 12);
    const floors = 1 + Math.floor(random() * (2 + downtown * 4));
    let below = ground(column, row);
    for (let floor = 1; floor <= floors; floor++) {
      const above = node(column * BLOCK, floor * 105, row * BLOCK);
      link(below, above, "tower");
      below = above;
    }
    tops.push({ index: below, column, row });
  }
  for (const top of tops) {
    const near = tops
      .filter((other) => other !== top && other.index > top.index)
      .map((other) => ({ other, gap: Math.hypot(other.column - top.column, other.row - top.row) }))
      .filter(({ gap }) => gap <= 4.2)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, 2);
    for (const { other } of near) link(top.index, other.index, "radio");
  }

  return { nodes, links };
}

const LOOK = {
  street: { alpha: 0.3, width: 1, dash: [] },
  tower: { alpha: 0.4, width: 1, dash: [] },
  radio: { alpha: 0.42, width: 1, dash: [2, 5] },
  arch: { alpha: 0.78, width: 1.25, dash: [] },
};

export function mountMesh(canvas) {
  const context = canvas.getContext("2d");
  const scene = buildScene();
  const random = seeded(7);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let points = [];
  let colors = { line: "#fff", packet: "#fff" };
  let packets = [];
  let frame = 0;
  let last = 0;
  let visible = true;

  function project() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const style = getComputedStyle(canvas);
    colors = { line: style.color, packet: style.getPropertyValue("--packet").trim() || style.color };
    const center = width * (parseFloat(style.getPropertyValue("--center")) || 0.5);
    const room = Math.min(center, width - center) * 2;
    const focal = Math.min((height * 0.74 * CAMERA.distance) / ARCH_HEIGHT, (room * 0.86 * CAMERA.distance) / (ARCH_HALF_SPAN * 2));
    const horizon = height * 0.84 - (CAMERA.height * focal) / CAMERA.distance;
    points = scene.nodes.map(({ x, y, z }) => {
      const depth = CAMERA.distance + z;
      const scale = focal / depth;
      return { x: center + x * scale, y: horizon + (CAMERA.height - y) * scale, fog: Math.min(1, CAMERA.distance / depth) ** 1.6 };
    });
    for (const one of scene.links) {
      const a = points[one.a];
      const b = points[one.b];
      one.length = Math.hypot(b.x - a.x, b.y - a.y);
      one.fog = (a.fog + b.fog) / 2;
    }
  }

  function launch(packet = {}) {
    packet.link = Math.floor(random() * scene.links.length);
    packet.forward = random() < 0.5;
    packet.travelled = 0;
    packet.speed = 34 + random() ** 2 * 150;
    packet.marked = random() < 0.2;
    packet.hops = 4 + Math.floor(random() * 22);
    return packet;
  }

  function advance(packet, seconds) {
    packet.travelled += packet.speed * seconds;
    let current = scene.links[packet.link];
    while (packet.travelled > current.length) {
      packet.travelled -= current.length;
      const arrived = packet.forward ? current.b : current.a;
      const exits = scene.nodes[arrived].links.filter((index) => index !== packet.link);
      if (!exits.length || --packet.hops < 0) return launch(packet);
      packet.link = exits[Math.floor(random() * exits.length)];
      current = scene.links[packet.link];
      packet.forward = current.a === arrived;
    }
    return packet;
  }

  function draw() {
    context.clearRect(0, 0, width, height);
    context.strokeStyle = colors.line;
    context.fillStyle = colors.line;
    for (const [kind, look] of Object.entries(LOOK)) {
      context.lineWidth = look.width;
      context.setLineDash(look.dash);
      for (const band of [0.25, 0.5, 0.75, 1]) {
        context.globalAlpha = look.alpha * band;
        context.beginPath();
        for (const one of scene.links) {
          if (one.kind !== kind || one.fog > band || one.fog <= band - 0.25) continue;
          context.moveTo(points[one.a].x, points[one.a].y);
          context.lineTo(points[one.b].x, points[one.b].y);
        }
        context.stroke();
      }
    }
    context.setLineDash([]);
    for (const point of points) {
      context.globalAlpha = 0.5 * point.fog;
      context.fillRect(point.x - 1, point.y - 1, 2, 2);
    }
    for (const packet of packets) {
      const one = scene.links[packet.link];
      const from = points[packet.forward ? one.a : one.b];
      const to = points[packet.forward ? one.b : one.a];
      const at = one.length ? packet.travelled / one.length : 0;
      const tail = one.length ? Math.max(0, packet.travelled - 26) / one.length : 0;
      const x = from.x + (to.x - from.x) * at;
      const y = from.y + (to.y - from.y) * at;
      const size = one.kind === "arch" ? 4 : 2 + 2 * one.fog;
      context.strokeStyle = context.fillStyle = packet.marked ? colors.packet : colors.line;
      context.globalAlpha = 0.45;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(from.x + (to.x - from.x) * tail, from.y + (to.y - from.y) * tail);
      context.lineTo(x, y);
      context.stroke();
      context.globalAlpha = 1;
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }
    context.globalAlpha = 1;
  }

  function tick(now) {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const packet of packets) advance(packet, seconds);
    draw();
    frame = requestAnimationFrame(tick);
  }

  function run() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (still.matches || !visible || document.hidden) return draw();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    if (!canvas.offsetWidth) return;
    project();
    if (!packets.length) {
      packets = Array.from({ length: 34 }, () => launch());
      for (const packet of packets) advance(packet, random() * 3);
    }
    run();
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  document.addEventListener("visibilitychange", run);
  still.addEventListener("change", run);
}
