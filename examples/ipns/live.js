const CHANNELS = [
  { at: 0.14, wide: 0.05, level: 0.62, pace: 0.9 },
  { at: 0.3, wide: 0.05, level: 0.4, pace: 1.3 },
  { at: 0.52, wide: 0.09, level: 0.86, pace: 0.6 },
  { at: 0.74, wide: 0.16, level: 0.7, pace: 0.45 },
];

function noise(position, time) {
  return Math.sin(position * 91 + time * 5.1) * 0.5 + Math.sin(position * 37 - time * 3.3) * 0.35 + Math.sin(position * 173 + time * 8.7) * 0.15;
}

const SETTLED_AT = 4.6;

const DRAW = {
  spectrum(context, width, height, time) {
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 2) {
      const position = x / width;
      let level = 0.08 + noise(position, time) * 0.025;
      for (const channel of CHANNELS) {
        const offset = Math.abs(position - channel.at) / channel.wide;
        const shoulder = offset < 1 ? 1 : Math.max(0, 1 - (offset - 1) * 5);
        const busy = 0.72 + 0.28 * Math.sin(time * channel.pace + channel.at * 40);
        level = Math.max(level, shoulder * channel.level * busy + noise(position, time) * 0.04 * shoulder);
      }
      context.lineTo(x, height - 1 - level * (height - 8));
    }
    context.lineTo(width, height);
    context.globalAlpha = 0.12;
    context.fill();
    context.globalAlpha = 0.9;
    context.stroke();
  },

  rollout(context, width, height, time) {
    const columns = Math.max(8, Math.floor(width / 26));
    const rows = 3;
    const cell = Math.min((width - (columns - 1) * 6) / columns, (height - (rows - 1) * 6) / rows);
    const top = (height - rows * cell - (rows - 1) * 6) / 2;
    const total = columns * rows;
    const cycle = (time * 3.2) % (total + 10);
    for (let index = 0; index < total; index++) {
      const x = (index % columns) * (cell + 6);
      const y = top + Math.floor(index / columns) * (cell + 6);
      const state = cycle - index;
      context.globalAlpha = state > 1 ? 0.85 : 0.5;
      if (state > 1) context.fillRect(x, y, cell, cell);
      else context.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      if (state > 0 && state <= 1) {
        context.globalAlpha = 0.85;
        context.fillRect(x, y, cell * state, cell);
      }
    }
  },

  radio(context, width, height, time) {
    const reach = Math.hypot(width, height);
    context.fillRect(0, height - 6, 6, 6);
    for (let ring = 0; ring < 7; ring++) {
      const radius = ((time * 46 + (ring * reach) / 7) % reach) + 8;
      context.globalAlpha = 0.85 * (1 - radius / reach) ** 1.4;
      context.beginPath();
      context.arc(3, height - 3, radius, -Math.PI / 2, 0);
      context.stroke();
    }
    for (const [x, y] of [[0.3, 0.55], [0.52, 0.2], [0.7, 0.7], [0.93, 0.35]]) {
      const distance = Math.hypot(x * width - 3, y * height - (height - 3));
      const sinceFront = (((time * 46 - distance) % (reach / 7)) + reach / 7) % (reach / 7);
      context.globalAlpha = sinceFront < 22 ? 1 : 0.4;
      if (sinceFront < 22) context.fillRect(x * width - 4, y * height - 4, 8, 8);
      else context.strokeRect(x * width - 3.5, y * height - 3.5, 7, 7);
    }
  },

  topology(context, width, height, time) {
    const tiers = [[0.5], [0.2, 0.8], [0.08, 0.36, 0.64, 0.92], [0.02, 0.14, 0.3, 0.42, 0.58, 0.7, 0.86, 0.98]];
    const place = (tier, index) => [6 + (tier / 3) * (width - 12), 6 + tiers[tier][index] * (height - 12)];
    context.globalAlpha = 0.45;
    context.beginPath();
    for (let tier = 0; tier < 3; tier++) {
      tiers[tier].forEach((_, index) => {
        for (const child of [index * 2, index * 2 + 1]) {
          context.moveTo(...place(tier, index));
          context.lineTo(...place(tier + 1, child));
        }
      });
    }
    context.stroke();
    context.globalAlpha = 1;
    tiers.forEach((tier, depth) => tier.forEach((_, index) => {
      const [x, y] = place(depth, index);
      context.fillRect(x - 3, y - 3, 6, 6);
    }));
    for (let packet = 0; packet < 5; packet++) {
      const pace = 0.22 + packet * 0.07;
      const journey = time * pace + packet * 0.37;
      const leaf = Math.floor(Math.abs(Math.sin(Math.floor(journey) * 12.9898 + packet * 78.233) * 43758.5453) % 8);
      const along = (journey % 1) * 3;
      const outbound = packet % 2 === 0;
      const progress = outbound ? along : 3 - along;
      const tier = Math.min(2, Math.floor(progress));
      const [fromX, fromY] = place(tier, leaf >> (3 - tier));
      const [toX, toY] = place(tier + 1, leaf >> (2 - tier));
      const part = progress - tier;
      context.fillRect(fromX + (toX - fromX) * part - 2.5, fromY + (toY - fromY) * part - 2.5, 5, 5);
    }
  },

  rack(context, width, height, time) {
    const units = 4;
    const tall = (height - (units - 1) * 5) / units;
    const cycle = (time * 0.9) % (units + 5);
    for (let unit = 0; unit < units; unit++) {
      const seated = Math.min(1, Math.max(0, cycle - unit));
      if (!seated) continue;
      const y = (units - 1 - unit) * (tall + 5);
      const slide = (1 - seated) ** 3 * 40;
      context.globalAlpha = 0.55 * seated;
      context.strokeRect(0.5 + slide, y + 0.5, width - 1 - slide, tall - 1);
      const powered = cycle - unit > 1.4;
      for (let port = 0; port * 11 + 30 < width - 12; port++) {
        const lit = powered && Math.sin(time * (2 + ((port * 7 + unit * 3) % 5)) + port * 1.7 + unit) > -0.2;
        context.globalAlpha = (lit ? 0.9 : 0.28) * seated;
        context.fillRect(30 + port * 11 + slide, y + tall / 2 - 2.5, 5, 5);
      }
      context.globalAlpha = powered ? 1 : 0.3;
      context.fillRect(9 + slide, y + tall / 2 - 3, 6, 6);
    }
  },

  terminal(context, width, height, time) {
    const lines = [0.46, 0.72, 0.3, 0.58, 0.82];
    const gap = height / lines.length;
    const typed = (time * 1.5) % (lines.length + 2.5);
    lines.forEach((length, index) => {
      const shown = Math.min(1, Math.max(0, typed - index));
      if (!shown) return;
      const y = index * gap + gap / 2;
      const end = 16 + (width - 28) * length * shown;
      context.globalAlpha = 0.9;
      context.fillRect(0, y - 2.5, 5, 5);
      context.globalAlpha = 0.5;
      context.fillRect(16, y - 1, end - 16, 2);
      if (shown < 1 || (index === lines.length - 1 && Math.floor(time * 2.4) % 2)) {
        context.globalAlpha = 1;
        context.fillRect(end + 4, y - 6, 7, 12);
      }
    });
  },

  heat(context, width, height, time) {
    const rows = 4;
    const cell = (height - (rows - 1) * 4) / rows;
    const columns = Math.floor((width + 4) / (cell + 4));
    const shift = Math.floor(time * 2.2);
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) {
        const sample = Math.abs(Math.sin((column + shift) * 12.9898 + row * 78.233) * 43758.5453) % 1;
        const fault = (column + shift) % 29 === 0 && row === (((column + shift) / 29) | 0) % rows;
        context.globalAlpha = fault ? 1 : 0.1 + sample * 0.38;
        context.fillRect(column * (cell + 4), row * (cell + 4), cell, cell);
      }
    }
  },

  wireframe(context, width, height, time) {
    const built = (time * 1.3) % 9;
    const side = Math.min(86, width * 0.24);
    context.globalAlpha = 0.55;
    context.strokeRect(0.5, 0.5, width - 1, height - 1);
    context.beginPath();
    context.moveTo(0, 14.5);
    context.lineTo(width, 14.5);
    context.moveTo(side + 0.5, 14);
    context.lineTo(side + 0.5, height);
    context.stroke();
    context.globalAlpha = 0.9;
    for (let dot = 0; dot < 3; dot++) context.fillRect(6 + dot * 8, 5, 4, 4);
    for (let item = 0; item < 4; item++) {
      context.globalAlpha = built > item * 0.5 ? (item === 1 ? 0.9 : 0.35) : 0;
      context.fillRect(8, 24 + item * 16, side - 16, 6);
    }
    const blocks = [[0, 0, 0.3, 0.42], [0.34, 0, 0.3, 0.42], [0.68, 0, 0.32, 0.42], [0, 0.52, 0.64, 0.48], [0.68, 0.52, 0.32, 0.48]];
    const areaX = side + 12;
    const areaY = 26;
    const areaWidth = width - areaX - 12;
    const areaHeight = height - areaY - 12;
    blocks.forEach(([x, y, wide, tall], index) => {
      const grown = Math.min(1, Math.max(0, built - 2 - index * 0.7));
      if (!grown) return;
      context.globalAlpha = 0.22 + 0.5 * (grown < 1);
      context.fillRect(areaX + x * areaWidth, areaY + y * areaHeight, wide * areaWidth * grown, tall * areaHeight);
    });
  },

  monitor(context, width, height, time) {
    const value = (position) => {
      const moment = time * 0.35 + position * 3.4;
      const spike = Math.max(0, Math.sin(moment * 0.83 + 1.2)) ** 14;
      return 0.36 + Math.sin(moment * 2.1) * 0.1 + Math.sin(moment * 5.3) * 0.05 + noise(position * 0.2, moment * 0.2) * 0.04 + spike * 0.42;
    };
    const end = width - 8;
    context.beginPath();
    for (let x = 0; x <= end; x += 2) context.lineTo(x, height - 4 - value(x / width) * (height - 10));
    context.globalAlpha = 0.9;
    context.stroke();
    context.lineTo(end, height);
    context.lineTo(0, height);
    context.globalAlpha = 0.12;
    context.fill();
    context.globalAlpha = 1;
    context.fillRect(end - 3, height - 7 - value(end / width) * (height - 10), 6, 6);
  },
};

export function mountLive(canvas) {
  const context = canvas.getContext("2d");
  const paint = DRAW[canvas.dataset.live];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let frame = 0;

  function draw(now) {
    const ratio = Math.min(devicePixelRatio || 1, 4);
    const { width, height } = canvas.getBoundingClientRect();
    if (canvas.width !== Math.round(width * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.strokeStyle = context.fillStyle = getComputedStyle(canvas).color;
    context.lineWidth = 1.5;
    context.lineJoin = "round";
    paint(context, width, height, now / 1000 + SETTLED_AT);
    context.globalAlpha = 1;
    frame = still.matches || !visible || document.hidden ? 0 : requestAnimationFrame(draw);
  }

  function run() {
    cancelAnimationFrame(frame);
    draw(still.matches ? 0 : performance.now());
  }

  new ResizeObserver(run).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  document.addEventListener("visibilitychange", run);
  still.addEventListener("change", run);
}
