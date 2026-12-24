import { createRng } from "./rng.js";

const TURN = Math.PI * 2;

export function generateArena(seed = 42, radius = 26) {
  const rng = createRng(seed ^ 0x51a7b3);

  const floorRings = [];
  const ringDefs = [
    { r0: 0.4, r1: 4.5, segs: 12, y: 0.28 },
    { r0: 4.5, r1: 7.4, segs: 18, y: 0.14 },
    { r0: 7.4, r1: 12.2, segs: 24, y: 0 },
    { r0: 12.2, r1: 17.8, segs: 28, y: 0 },
    { r0: 17.8, r1: 23.8, segs: 32, y: 0 },
    { r0: 23.8, r1: radius, segs: 32, y: -0.18 },
  ];

  for (let ri = 0; ri < ringDefs.length; ri++) {
    const def = ringDefs[ri];
    const step = TURN / def.segs;
    const phase = (ri % 2) * (step * 0.5);
    for (let si = 0; si < def.segs; si++) {
      const a0 = phase + si * step + 0.012;
      const a1 = phase + (si + 1) * step - 0.012;
      const cracked = rng.chance(0.08);
      const tone = Math.round(rng.range(-10, 10));
      const drop = cracked ? rng.range(-0.08, -0.02) : 0;
      floorRings.push({
        ring: ri,
        r0: def.r0 + 0.05,
        r1: def.r1 - 0.05,
        a0,
        a1,
        aMid: (a0 + a1) * 0.5,
        rMid: (def.r0 + def.r1) * 0.5,
        y: def.y + drop,
        tone,
        cracked,
      });
    }
  }

  const pillars = [];
  const pillarCount = 12;
  const gateAngles = [Math.PI / 2, Math.PI * 0.78, Math.PI * 0.22];
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * TURN;
    let isGate = false;
    for (let g = 0; g < gateAngles.length; g++) {
      let diff = Math.abs(angle - gateAngles[g]);
      if (diff > Math.PI) diff = TURN - diff;
      if (diff < 0.19) isGate = true;
    }
    const dist = radius - 2.3 + rng.range(-0.6, 0.7);
    const broken = !isGate && rng.chance(0.45);
    const height = isGate
      ? rng.range(10.5, 13.0)
      : broken
        ? rng.range(3.2, 7.8)
        : rng.range(9.2, 12.8);
    const width = isGate ? rng.range(2.2, 2.6) : rng.range(1.65, 2.25);
    pillars.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      angle,
      width,
      height,
      broken,
      isGate,
      tilt: broken ? rng.range(-0.08, 0.08) : 0,
      capStep: rng.chance(0.6),
    });
  }

  const outerArches = [];
  const archCount = 16;
  for (let i = 0; i < archCount; i++) {
    const angle = (i / archCount) * TURN + 0.11;
    const dist = radius + rng.range(10.5, 16.5);
    outerArches.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      angle,
      width: rng.range(3.2, 5.2),
      height: rng.range(16, 26),
      depth: rng.range(1.8, 3.0),
    });
  }

  const rubble = [];
  const rubbleCount = 38;
  for (let i = 0; i < rubbleCount; i++) {
    const angle = rng.range(0, TURN);
    const dist = rng.range(15.5, radius - 0.8);
    rubble.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      w: rng.range(0.45, 1.35),
      h: rng.range(0.28, 0.88),
      d: rng.range(0.4, 1.15),
      yaw: rng.range(0, TURN),
    });
  }

  const rimBlocks = [];
  const rimCount = 32;
  for (let i = 0; i < rimCount; i++) {
    const angle = (i / rimCount) * TURN;
    rimBlocks.push({
      x: Math.cos(angle) * (radius - 0.15),
      z: Math.sin(angle) * (radius - 0.15),
      angle,
      w: 5.2,
      h: 2.2,
      d: 1.6,
      missing: rng.chance(0.1),
    });
  }

  const dust = new Float32Array(130 * 4);
  for (let i = 0; i < 130; i++) {
    const o = i * 4;
    const a = rng.range(0, TURN);
    const r = rng.range(1, radius + 3);
    dust[o] = Math.cos(a) * r;
    dust[o + 1] = rng.range(0.6, 15.0);
    dust[o + 2] = Math.sin(a) * r;
    dust[o + 3] = rng.range(0.35, 1.0);
  }

  const ribs = [];
  const ribCount = 8;
  for (let i = 0; i < ribCount; i++) {
    const angle = (i / ribCount) * TURN + 0.2;
    const rInner = radius + 6;
    const rOuter = radius + 16;
    ribs.push({
      x0: Math.cos(angle) * rOuter,
      z0: Math.sin(angle) * rOuter,
      x1: Math.cos(angle) * rInner * 0.55,
      z1: Math.sin(angle) * rInner * 0.55,
    });
  }

  return {
    radius,
    floorRings,
    pillars,
    outerArches,
    rubble,
    rimBlocks,
    dust,
    ribs,
  };
}
