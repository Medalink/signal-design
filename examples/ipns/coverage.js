const PLAN = { width: 100, height: 46, corridor: [20, 26] };

const ROOMS = [
  ...Array.from({ length: 8 }, (_, index) => ({ x: index * 8, y: 0, width: 8, height: 20 })),
  { x: 64, y: 0, width: 36, height: 20, name: "Library" },
  ...Array.from({ length: 5 }, (_, index) => ({ x: index * 8, y: 26, width: 8, height: 20 })),
  { x: 40, y: 26, width: 22, height: 20, name: "Cafeteria" },
  { x: 62, y: 26, width: 38, height: 20, name: "Gym" },
];

const ACCESS_POINTS = [
  ...Array.from({ length: 8 }, (_, index) => [index * 8 + 4, 12]),
  [70, 11], [82, 11], [94, 11],
  ...Array.from({ length: 5 }, (_, index) => [index * 8 + 4, 34]),
  [46, 35], [56, 35],
  [69, 31], [69, 41], [91, 31], [91, 41],
].map(([x, y], index) => ({ x, y, number: index + 1 }));

const WALK = [[2, 23], [60, 23], [80, 36], [94, 38], [80, 30], [62, 23], [84, 23], [82, 10], [70, 12], [66, 23], [2, 23]];

export const BANDS = {
  "2.4": { reach: 36, channels: [1, 6, 11] },
  5: { reach: 26, channels: [36, 44, 52, 60, 100, 108, 149, 157] },
  6: { reach: 20, channels: [5, 21, 37, 53, 69, 85, 101, 117] },
};

const STRONGEST_DBM = -40;
const DBM_SPAN = 40;

function strength(band, apX, apY, x, y) {
  return Math.max(0, 1 - (Math.hypot(apX - x, apY - y) / BANDS[band].reach) ** 1.2);
}

function strongest(band, x, y) {
  let best = ACCESS_POINTS[0];
  let level = 0;
  for (const point of ACCESS_POINTS) {
    const here = strength(band, point.x, point.y, x, y);
    if (here > level) {
      level = here;
      best = point;
    }
  }
  return { point: best, level };
}

function walkAt(distance) {
  let left = distance;
  for (let index = 1; index < WALK.length; index++) {
    const [fromX, fromY] = WALK[index - 1];
    const [toX, toY] = WALK[index];
    const span = Math.hypot(toX - fromX, toY - fromY);
    if (left <= span) return [fromX + ((toX - fromX) * left) / span, fromY + ((toY - fromY) * left) / span];
    left -= span;
  }
  return WALK[0];
}

const WALK_LENGTH = WALK.reduce((total, [x, y], index) => (index ? total + Math.hypot(x - WALK[index - 1][0], y - WALK[index - 1][1]) : 0), 0);

export function mountCoverage(canvas, report) {
  const context = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let band = "5";
  let field = [];
  let scale = 1;
  let unit = 1;
  let width = 0;
  let height = 0;
  let colors = { line: "#fff", mark: "#fff", font: "sans-serif" };
  let visible = false;
  let frame = 0;
  let serving = null;
  let handedOver = -10;

  const channelOf = (point) => BANDS[band].channels[(point.number * 3) % BANDS[band].channels.length];

  function measure() {
    const ratio = Math.min(devicePixelRatio || 1, 4);
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.min((width - 2) / PLAN.width, (height - 2) / PLAN.height);
    unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const style = getComputedStyle(canvas);
    colors = { line: style.color, mark: style.getPropertyValue("--packet").trim() || style.color, font: style.fontFamily };
    const step = Math.max(1.15, (9 * unit) / scale);
    field = [];
    for (let y = step / 2; y < PLAN.height; y += step) {
      for (let x = step / 2; x < PLAN.width; x += step) field.push({ x, y, level: strongest(band, x, y).level });
    }
  }

  function draw(now) {
    const time = now / 1000;
    const left = (width - PLAN.width * scale) / 2;
    const top = (height - PLAN.height * scale) / 2;
    const at = (x, y) => [left + x * scale, top + y * scale];
    context.clearRect(0, 0, width, height);
    context.fillStyle = context.strokeStyle = colors.line;

    for (const dot of field) {
      const heat = dot.level ** 2.4;
      const size = (1.2 + heat * Math.min(7, (scale / unit) * 0.7)) * unit;
      const [x, y] = at(dot.x, dot.y);
      context.globalAlpha = 0.1 + heat * 0.75;
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }

    context.globalAlpha = 0.55;
    context.lineWidth = 1;
    context.beginPath();
    for (const room of ROOMS) context.rect(...at(room.x, room.y), room.width * scale, room.height * scale);
    context.rect(...at(0, 0), PLAN.width * scale, PLAN.height * scale);
    context.stroke();

    if (scale > 5.4 * unit) {
      context.globalAlpha = 0.9;
      context.font = "500 " + 14 * unit + "px " + colors.font;
      context.textBaseline = "top";
      for (const room of ROOMS) {
        if (!room.name) continue;
        const [x, y] = at(room.x, room.y);
        context.clearRect(x + 1, y + 1, context.measureText(room.name).width + 20 * unit, 30 * unit);
        context.fillText(room.name, x + 10 * unit, y + 9 * unit);
      }
    }

    const [clientX, clientY] = walkAt(still.matches ? 96 : (time * 5.5) % WALK_LENGTH);
    const best = strongest(band, clientX, clientY);
    if (best.point !== serving) {
      serving = best.point;
      handedOver = time;
    }

    for (const point of ACCESS_POINTS) {
      const [x, y] = at(point.x, point.y);
      const current = point === serving;
      if (!still.matches) {
        const pulse = (time * 0.5 + point.number * 0.37) % 1;
        context.globalAlpha = (current ? 0.6 : 0.22) * (1 - pulse);
        context.strokeStyle = current ? colors.mark : colors.line;
        context.beginPath();
        context.arc(x, y, 4 * unit + pulse * BANDS[band].reach * scale * 0.34, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
      context.fillStyle = current ? colors.mark : colors.line;
      context.fillRect(x - 4 * unit, y - 4 * unit, 8 * unit, 8 * unit);
      if (scale > 7.2 * unit) {
        const label = String(channelOf(point));
        context.font = "500 " + 12 * unit + "px " + colors.font;
        context.textBaseline = "middle";
        context.clearRect(x + 6 * unit, y - 8 * unit, context.measureText(label).width + 7 * unit, 16 * unit);
        context.fillStyle = colors.line;
        context.fillText(label, x + 9 * unit, y + unit);
      }
    }

    const [x, y] = at(clientX, clientY);
    const [apX, apY] = at(serving.x, serving.y);
    const flash = Math.max(0, 1 - (time - handedOver) / 0.42);
    context.strokeStyle = context.fillStyle = colors.mark;
    context.globalAlpha = 0.55 + flash * 0.45;
    context.lineWidth = (1.5 + flash * 1.5) * unit;
    context.beginPath();
    context.moveTo(apX, apY);
    context.lineTo(x, y);
    context.stroke();
    context.globalAlpha = 1;
    context.beginPath();
    context.arc(x, y, 5 * unit, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;

    report({ accessPoint: serving.number, channel: channelOf(serving), signal: Math.round(STRONGEST_DBM - (1 - best.level) * DBM_SPAN) });
    frame = still.matches || !visible || document.hidden ? 0 : requestAnimationFrame(draw);
  }

  function run() {
    cancelAnimationFrame(frame);
    if (!canvas.offsetWidth) return;
    draw(performance.now());
  }

  function resize() {
    if (!canvas.offsetWidth) return;
    measure();
    run();
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  document.addEventListener("visibilitychange", run);
  still.addEventListener("change", run);

  return {
    setBand(next) {
      band = next;
      serving = null;
      resize();
    },
  };
}
