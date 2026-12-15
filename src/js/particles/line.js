import { grain, stamp } from "./raster.js";
import { particleRanges } from "./settings.js";
import { glint, emit } from "./light.js";

const TAU = 2 * Math.PI;
const LIMIT = 8192;
const fract = (x) => x - Math.floor(x);
const clamp = (x) => Math.min(1, Math.max(0, x));
function ease(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
let grains;

function scatter() {
  let seed = 17;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const values = new Float32Array(LIMIT * 6);
  for (let i = 0; i < LIMIT; i++) {
    const angle = random() * TAU;
    const k = i * 6;
    values[k] = fract(i * 0.61803398875);
    values[k + 1] = random();
    values[k + 2] = random() * 2 - 1;
    values[k + 3] = random();
    values[k + 4] = Math.cos(angle);
    values[k + 5] = Math.sin(angle);
  }
  return values;
}

function offsets(field, index, count) {
  let state = field.offsets[index];
  if (!state || state.length < count * 4) {
    const next = new Float32Array(4 * Math.min(LIMIT, Math.max(128, count * 2)));
    if (state) next.set(state);
    state = field.offsets[index] = next;
  }
  return state;
}

export function particleCount(path, field) {
  const { density } = field.options;
  const fraction = density / particleRanges.density[1];
  const budget = Math.ceil(field.limit * fraction ** 0.25);
  const samplesPerPixel = density * (path.dynamic ? 1.25 : 2);
  return Math.min(budget, Math.ceil(path.length * samplesPerPixel));
}

function samples(path, n, start, dots) {
  if (path.dynamic) return null;
  if (path.origins?.length === n * 4 && path.seed === start) return path.origins;
  const origins = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    path.sample(dots[((i + start) & (LIMIT - 1)) * 6]);
    origins[4 * i] = path.x;
    origins[4 * i + 1] = path.y;
    origins[4 * i + 2] = path.nx;
    origins[4 * i + 3] = path.ny;
  }
  path.origins = origins;
  path.seed = start;
  return origins;
}

export function drawParticles(ctx, field, path, batch, offset = 0, alpha = 1) {
  if (field.level <= 0 || path.length <= 0 || alpha <= 0 || !field.options.opacity) return;
  const { motion, speed, size, spread, opacity, seed, attraction, repulsion, radius, trail, lifetime } = field.options;
  const n = particleCount(path, field);
  const t = field.time;
  const sweep = fract(t * 0.4 + offset * 0.38);
  const scale = alpha * field.level * opacity;
  const phase = t * 1000 / lifetime;
  const dots = (grains ??= scatter());
  const start = (Math.imul(seed, 2654435761) >>> 16) + offset * 157;
  const near = field.pointer;
  let px = near?.x;
  let py = near?.y;
  if (near && path.rotation) {
    const dx = px - path.center;
    const dy = py - path.center;
    const cos = Math.cos(path.rotation);
    const sin = Math.sin(path.rotation);
    px = path.center + dx * cos + dy * sin;
    py = path.center + dy * cos - dx * sin;
  }
  const distance = radius > 0 ? 1 / radius : 0;
  const tracking = near && distance && (attraction || repulsion);
  const displacement = tracking || field.returning ? offsets(field, offset, n) : null;
  const wave = motion === "wave";
  const scatterAll = motion === "scatter";
  const trailScale = 1 / Math.max(0.001, trail);
  const source = field.from;
  const burst = field.burst;
  const attack = field.attack;
  const release = field.release;
  const origins = samples(path, n, start, dots);
  const raster = field.raster;
  const { glow, halo, sparks, pulse: power } = field.options;
  const flash = burst * (1 - burst) * 4;
  const lightStride = path.dynamic ? 3 : 6;
  const spacing = Math.min(2, path.length * 2.8 / n) * (lightStride / 6);
  const reach = path.inset ? Math.min(14, halo) : halo;
  const reachScale = 1 / Math.max(1, spread * 1.2);
  const rising = !path.dynamic && !path.inset;
  const strength = glow * scale * spacing * (field.dark ? 1 : 0.55) * (path.inset ? 0.75 : 1);
  const { arrive, shatter, assemble } = field;
  const forming = assemble && arrive < 1;
  const flow = motion === "assemble" ? 0 : forming ? ease((arrive - 0.86) / 0.14) : 1;
  const room = path.inset || path.dynamic ? spread * 0.9 : spread * 3.8;
  const even = Math.min(1, 1.15 * path.length / Math.max(1, n * size));
  const glowing = assemble ? 0.085 : 0.16;
  const sparse = even === 1 && !path.inset;
  const heatUp = sparse ? 0.38 : 0.72;
  const swell = sparse ? 0.6 : 1.1;
  for (let i = 0; i < n; i++) {
    const k = ((i + start) & (LIMIT - 1)) * 6;
    const u = dots[k];
    const pace = dots[k + 1];
    const side = dots[k + 2];
    const light = dots[k + 3];
    const j = i * 4;
    if (!origins) {
      path.sample(u);
      if (path.alpha <= 0) continue;
    }
    const ox = origins ? origins[j] : path.x;
    const oy = origins ? origins[j + 1] : path.y;
    const nx = origins ? origins[j + 2] : path.nx;
    const ny = origins ? origins[j + 3] : path.ny;
    const lag = fract(speed < 0 ? u - sweep : sweep - u);
    const tail = flow * Math.max(0, 1 - lag * trailScale);
    const life = fract(phase * (0.75 + light * 0.5) + pace);
    const pulse = life * (1 - life) * 4;
    const peak = tail * tail * tail;
    const current = peak * power;
    const ember = (flow || path.dynamic) && light > 1 - sparks * 0.06;
    const plume = scatterAll ? 1 : wave ? Math.max(0, 1 - Math.min(lag, 1 - lag) * 5) : tail * tail * (1 - tail) * 5.4;
    const weight = side * side;
    const flight = 1 - (1 - life) * (1 - life);
    const lift = ember ? side * spread * flight * (0.3 + 0.9 * sparks + current)
      : side * weight * spread * ((assemble ? 0 : 0.018) + plume * weight * pulse * (assemble ? 0.87 : 1.45));
    const along = lift * (pace - 0.5);
    let anchorX = ox;
    let anchorY = oy;
    let x = ox + nx * lift - ny * along;
    let y = oy + ny * lift + nx * along - (ember && rising ? spread * flight * flight * (0.2 + 0.5 * pace) : 0);
    let molten = 0;
    if (forming && !ember) {
      const order = speed < 0 ? 1 - u : u;
      const begin = shatter ? 0.5 + order * 0.07 + pace * 0.1 : order * 0.42 + pace * 0.08;
      const flightTime = shatter ? 0.19 : 0.28;
      const flown = clamp((arrive - begin) / flightTime);
      const blast = shatter ? ease((arrive - Math.abs(u - 0.5) * 0.41 - pace * 0.015) / 0.18) : 1;
      const away = blast * (1 - ease(flown));
      molten = flown < 1 ? flown ** 4 : 1 - ease((arrive - begin - flightTime) / (shatter ? 0.14 : 0.22));
      if (source && arrive < 0.78) {
        const from = i % (source.length / 2) * 2;
        const remaining = 1 - ease((arrive - 0.24 - pace * 0.08) / 0.46);
        anchorX += (source[from] - ox) * remaining;
        anchorY += (source[from + 1] - oy) * remaining;
      }
      const thick = side * size * 0.75 * molten;
      x += anchorX - ox + nx * thick;
      y += anchorY - oy + ny * thick;
      if (away > 0) {
        const far = room * (0.12 + 0.88 * pace * pace);
        const turn = (away * 1.9 + t * 0.5) * (side < 0 ? -1 : 1);
        const cos = Math.cos(turn);
        const sin = Math.sin(turn);
        const dx = dots[k + 4] * far + nx * side * room * 0.3;
        const dy = dots[k + 5] * far + ny * side * room * 0.3;
        x += (dx * cos - dy * sin) * away;
        y += (dx * sin + dy * cos) * away;
      }
    }
    let charge = current + flash * power + molten * heatUp;
    if (displacement) {
      let tx = 0, ty = 0;
      if (tracking) {
        const dx = ox - px;
        const dy = oy - py;
        const squared = dx * dx + dy * dy;
        if (squared < radius * radius) {
          const d = Math.sqrt(squared);
          const falloff = 1 - d * distance;
          charge += falloff * (0.35 + power);
          const force = falloff * (path.inset ? 0.24 : 1);
          const push = spread * force * falloff * (0.85 + pace * 1.8) * repulsion;
          const pull = attraction * force * (1 - falloff) * (0.3 + light);
          const radial = push / Math.max(1, d) - pull;
          tx = dx * radial + dots[k + 4] * push * pulse * 0.85;
          ty = dy * radial + dots[k + 5] * push * pulse * 0.85;
        }
      }
      if (tx || ty || displacement[j] || displacement[j + 1] || displacement[j + 2] || displacement[j + 3]) {
        const spring = tx || ty ? attack : release;
        const dx = displacement[j] - tx;
        const dy = displacement[j + 1] - ty;
        const vx = displacement[j + 2];
        const vy = displacement[j + 3];
        x += displacement[j] = tx + dx * spring.position + vx * spring.travel;
        y += displacement[j + 1] = ty + dy * spring.position + vy * spring.travel;
        displacement[j + 2] = vx * spring.velocity - dx * spring.force;
        displacement[j + 3] = vy * spring.velocity - dy * spring.force;
      }
    }
    if (burst) {
      const elapsed = Math.min(1, (1 - burst) * (1 + 0.4 * light));
      const rest = 1 - elapsed;
      if (source) {
        const j = i % (source.length / 2) * 2;
        const blend = rest * rest * (1 + 2 * elapsed);
        x += (source[j] - x) * blend;
        y += (source[j + 1] - y) * blend;
      }
      const drift = spread * elapsed * rest * rest * (3 + 21 * pace);
      x += dots[k + 4] * drift;
      y += dots[k + 5] * drift;
    }
    if (path.inset) {
      const inward = -((x - ox) * nx + (y - oy) * ny);
      if (inward > 0) {
        const excess = inward * inward / (inward + path.inset);
        x += excess * nx;
        y += excess * ny;
      }
    }
    if (field.capture) {
      field.capture[i * 2] = x;
      field.capture[i * 2 + 1] = y;
    }
    const drift = Math.abs(x - anchorX) + Math.abs(y - anchorY);
    const loose = Math.min(1, drift * 0.2);
    const far = Math.min(1, drift * reachScale);
    const brightness = scatterAll || assemble ? 1 : 0.76 + 0.24 * tail;
    const fade = ember ? Math.min(1, life * 7) * (1 - life) * (1 - life) : 1;
    const settled = 0.8 + light * 0.2;
    const adrift = assemble ? (0.18 + light * light * 0.92) * (0.7 + 0.3 * pulse)
      : (0.34 + light * 0.5) * (0.4 + 0.6 * pulse) * (1 - 0.5 * far);
    const energy = ember ? fade : settled + (adrift - settled) * loose;
    const shade = assemble && !path.flat ? 0.55 + 0.45 * u : 1;
    const w = size * (ember ? 0.5 + 0.55 * fade + 0.18 * charge
      : assemble ? 1 + 0.54 * molten + loose * (light * light * 0.7 - 0.6 - 0.54 * molten)
        : 0.84 + light * 0.3 - loose * (0.4 + 0.2 * far - light * 0.12));
    const a = scale * path.alpha * shade * Math.min(1.25, energy * brightness + 0.19 * charge);
    if (batch) {
      if (ember) {
        if (fade > 0.12) {
          glint(batch, x, y, Math.min(reach, (4 + pace * 6 + 3 * charge) * (0.55 + 0.45 * fade) * size / 1.5),
            glow * scale * path.alpha * fade * (0.5 + 0.6 * charge));
        }
      } else {
        if (i % lightStride === 0) {
          emit(batch, x, y, strength * path.alpha * shade * (glowing + 0.04 * pulse + 0.3 * charge) * (1 - 0.7 * far));
        }
        if (molten > 0.6 && light > 1 - sparks * 0.16) {
          glint(batch, x, y, Math.min(reach, (4 + pace * 6) * size / 1.5), glow * scale * molten * 0.8);
        }
      }
    }
    if (raster) stamp(raster, x, y, w, a * (even + (1 - even) * (ember ? 1 : loose)) * (1 + swell * molten));
    else grain(ctx, field, x, y, w, a);
  }
}

export function arcPath() {
  return {
    dynamic: true,
    flat: true,
    sample(u) {
      const angle = this.start + this.span * u;
      const pos = fract(angle / TAU);
      if (pos < this.from || pos >= this.to) {
        this.alpha = 0;
        return;
      }
      this.nx = Math.sin(angle - this.rotation);
      this.ny = -Math.cos(angle - this.rotation);
      this.x = this.center + this.radius * this.nx;
      this.y = this.center + this.radius * this.ny;
      this.alpha = 1 - this.tail * (1 - u);
    },
  };
}

export function particleField() {
  return {
    level: 0, time: 0, pointer: null, burst: 0, limit: LIMIT, returning: 0, arrive: 0, shatter: false, assemble: false,
    offsets: [], attack: {}, release: {}, from: null, capture: null,
  };
}

function spring(out, dt, rate) {
  const decay = Math.exp(-rate * dt);
  out.travel = dt * decay;
  out.position = decay + rate * out.travel;
  out.velocity = decay - rate * out.travel;
  out.force = rate * rate * out.travel;
}

export function advanceParticles(field, dt, active, duration, segments) {
  field.time += dt * field.options.speed;
  const recover = field.options.reassembly / 1000;
  const step = dt / duration;
  const hold = field.returning > duration && field.level;
  field.level = active ? Math.min(1, field.level + step) : hold ? field.level : Math.max(0, field.level - step);
  field.returning = Math.max(0, field.returning - dt);
  if (!field.pointer && !field.returning) field.offsets.length = 0;
  if (field.pointer || field.returning) {
    spring(field.attack, dt, 48);
    spring(field.release, dt, 7 / recover);
  }
  field.burst = Math.max(0, field.burst - dt / recover);
  if (!field.assemble) {
    field.arrive = 1;
    field.shatter = false;
  } else if (active) {
    const scale = field.options.trigger === "hover" ? 1 : field.shatter ? 2 : 1.7;
    field.arrive = Math.min(1, field.arrive + dt / (recover * scale));
    if (field.arrive === 1) field.shatter = false;
  } else {
    field.arrive = field.level ? Math.max(0, field.arrive - dt / (duration * 2)) : 0;
    field.shatter = false;
  }
  if (!field.burst && !field.shatter) field.from = null;
  field.limit = Math.floor(LIMIT / Math.max(1, segments));
}
