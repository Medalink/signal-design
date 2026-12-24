import { fragment } from "./glsl.js";
import { createPart, finite, unit } from "./surface.js";

const CHIPS = 4;

const source = fragment(`
vec3 heat(float h) { return mix(mix(EMBER, FIRE, ramp(0.0, 0.5, h)), HOT, ramp(0.5, 1.0, h)); }

void scene(vec2 p, inout vec3 o) {
  float health = uMain[0].x, flash = uMain[0].y;
  float l = max(length(p), 1e-3), alive = ramp(0.0, 0.05, health);
  vec2 n = p / l;
  float R = (0.13 + 0.5 * health) * alive;

  float full = l - (0.63 + wobble(p, 2.0, 0.05));
  line(o, full, PLAIN * 0.12 * step(0.42, fract(atan(p.y, p.x) * 7.64)), 0.003, 0.0);
  o += PLAIN * 0.09 * ramp(0.52, 0.72, fbm(vec3(turn(0.6) * p * 17.0 + 3.0 * noise(vec3(p * 9.0, 7.0)), 3.0))) * inside(full) * ramp(R, R + 0.12, l);

  float flame = fbm(vec3(n * 2.6, l * 2.6 - uTime * 1.5));
  float lick = fbm(vec3(n * 6.0, l * 5.0 - uTime * 2.6));
  float d = l - (R + ((flame - 0.42) * 0.42 + (lick - 0.45) * 0.16) * (0.35 + 0.65 * health) * alive);

  for (int i = 0; i < ${CHIPS}; i++) {
    float life = uA[i].y;
    if (life <= 0.0) continue;
    float gone = 1.0 - life, from = uA[i].z, size = uA[i].w;
    vec2 dir = toward(uA[i].x);
    d = max(d, 0.27 * size * ramp(0.0, 0.25, life) * (0.6 + 0.4 * flame) - length(p - dir * (from + 0.02)));
    vec2 q = turn(gone * 5.0) * (p - dir * (from + gone * 0.75) - vec2(-dir.y, dir.x) * gone * 0.12 * sin(float(i) * 3.0));
    float chip = length(q * vec2(1.0, 1.4)) - (0.105 * size * life + (noise(vec3(q * 14.0, float(i))) - 0.5) * 0.05 * life);
    paint(o, heat(life * 0.95) * (0.35 + life), inside(chip));
    o += FIRE * exp(-max(chip, 0.0) * 13.0) * life * 0.7;
  }

  vec2 warp = vec2(fbm(vec3(p * 3.0, uTime * 0.2)), fbm(vec3(p * 3.0 + 5.0, uTime * 0.2)));
  float vein = abs(fbm(vec3(p * 3.6 + warp * 1.4, uTime * 0.10)) - 0.5);
  float crack = ramp(0.07, 0.0, vein) + 0.35 * ramp(0.16, 0.03, vein);
  float crust = ramp(0.015, 0.11, -d);
  vec3 rock = heat(0.16 + 0.5 * crack + 0.22 * (1.0 - crust) + flash * 0.35)
    * (mix(1.2, 0.16 + 0.35 * flame * flame, crust * max(1.0 - crack, 0.0)) + crack * 1.3);
  rock += FIRE * 1.2 * exp(-l * l * 30.0) * (0.35 + 0.25 * sin(uTime * 2.6)) * (0.3 + crack);
  paint(o, rock, inside(d) * alive);
  o += FIRE * (exp(-max(d, 0.0) * 20.0) * 0.5 + exp(-max(d, 0.0) * 6.0) * 0.16) * (1.0 - inside(d)) * alive * (1.0 + flash);
  line(o, d, HOT * 0.6 * alive, 0.004, 0.1);

  for (int i = 0; i < 18; i++) {
    float k = float(i), phase = fract(uTime * (0.22 + hash(vec3(k, 1.0, 2.0)) * 0.25) + k * 0.37);
    vec2 at = toward(k * 2.4 + sin(uTime * 0.6 + k) * 0.4) * (R * 0.8 + phase * 0.55) + vec2(0.0, phase * 0.12);
    o += mix(FIRE, HOT, 0.4) * exp(-dot(p - at, p - at) * 9000.0) * (1.0 - phase) * 2.4 * alive;
  }
}`);

export function createEnemyFire(canvas, options = {}) {
  const chips = Array.from({ length: CHIPS }, () => ({ angle: 0, life: 0, from: 0, size: 1 }));
  let shown = 1;
  let flash = 0;
  let next = 0;

  const part = createPart(canvas, options, {
    source,
    advance({ health }, frame, { main, a }) {
      const target = unit(health, 1);
      shown = frame.toward(shown, target, target > shown ? 2.4 : 6);
      flash = frame.fade(flash, 6);
      main.set([target === 0 && shown < 0.01 ? 0 : shown, flash]);
      chips.forEach((chip, i) => {
        chip.life = frame.snap ? 0 : Math.max(0, chip.life - frame.dt * 0.95);
        a.set([chip.angle, chip.life, chip.from, chip.size], i * 4);
      });
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    hit({ angle, amount } = {}) {
      chips[next] = { angle: finite(angle), life: 1, from: 0.13 + 0.5 * shown, size: 0.7 + unit(amount, 0.12) * 2.5 };
      next = (next + 1) % CHIPS;
      flash = 1;
    },
    angleAt(clientX, clientY) {
      const { x, y } = part.unitsAt(clientX, clientY);
      return Math.atan2(x, y);
    },
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
