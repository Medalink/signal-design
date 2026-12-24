const SCHOOLS = ["fire", "frost", "shadow", "nature", "holy", "physical", "blood"];

function hashSeed(input) {
  const str = String(input);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const n = (v) => Number(v.toFixed(2));

const MOTIFS = {
  fire: [
    (r) => {
      const lean = (r() - 0.5) * 3;
      const w = 4.5 + r() * 2;
      return `<path d="M12 3L${n(12 + w)} 13L${n(12 + w * 0.45)} 20H${n(12 - w * 0.45)}L${n(12 - w)} 13Z"/><path d="M${n(12 + lean * 0.5)} 10L14.5 16L12 19L9.5 16Z"/>`;
    },
    (r) => {
      const rays = r() > 0.5 ? 6 : 5;
      const inner = 3.5 + r() * 1.5;
      const outer = 8.5 + r() * 1;
      const parts = [];
      for (let i = 0; i < rays; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / rays;
        parts.push(`<line x1="${n(12 + Math.cos(a) * inner)}" y1="${n(12 + Math.sin(a) * inner)}" x2="${n(12 + Math.cos(a) * outer)}" y2="${n(12 + Math.sin(a) * outer)}"/>`);
      }
      parts.push(`<polygon points="12,${n(12 - inner)} ${n(12 + inner * 0.85)},12 12,${n(12 + inner)} ${n(12 - inner * 0.85)},12"/>`);
      return parts.join("");
    },
    (r) => {
      const s = 1 + r() * 2;
      return `<path d="M5 19L${n(9 + s * 0.3)} 11L12 4L${n(15 - s * 0.3)} 11L19 19"/><path d="M8.5 19L12 11.5L15.5 19"/><path d="M4 19H20"/>`;
    },
    (r) => {
      const gap = 2.5 + r() * 1.5;
      return `<path d="M12 3L${n(12 + gap + 3.5)} 10L12 17L${n(12 - gap - 3.5)} 10Z"/><path d="M6.5 15L12 21L17.5 15"/><line x1="12" y1="7" x2="12" y2="13"/>`;
    },
    (r) => {
      const off = 1 + r() * 1.5;
      return `<path d="M6 18V${n(11 - off)}L9.5 13L12 5L14.5 13L18 ${n(11 - off)}V18Z"/><line x1="4.5" y1="20.5" x2="19.5" y2="20.5"/>`;
    },
    (r) => {
      const tilt = r() > 0.5 ? 1 : -1;
      return `<path d="M${12 - tilt * 6} 19L12 4L${12 + tilt * 6} 19"/><path d="M${12 - tilt * 3} 14H${12 + tilt * 3}"/><path d="M${12 + tilt * 4} 6L${12 + tilt * 7} 3.5"/><path d="M${12 - tilt * 7} 9L${12 - tilt * 4} 11"/>`;
    },
  ],
  frost: [
    (r) => {
      const w = 3.2 + r() * 1.8;
      return `<polygon points="12,3 ${n(12 + w)},10 12,21 ${n(12 - w)},10"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="${n(12 - w)}" y1="10" x2="${n(12 + w)}" y2="10"/>`;
    },
    (r) => {
      const spokes = r() > 0.4 ? 6 : 4;
      const barb = r() > 0.5;
      const out = [];
      for (let i = 0; i < spokes; i++) {
        const a = (i * Math.PI * 2) / spokes;
        const ex = 12 + Math.cos(a) * 8.5;
        const ey = 12 + Math.sin(a) * 8.5;
        out.push(`<line x1="12" y1="12" x2="${n(ex)}" y2="${n(ey)}"/>`);
        if (barb) {
          const bx = 12 + Math.cos(a) * 5.2;
          const by = 12 + Math.sin(a) * 5.2;
          out.push(`<path d="M${n(bx + Math.cos(a + 1.1) * 2.4)} ${n(by + Math.sin(a + 1.1) * 2.4)}L${n(bx)} ${n(by)}L${n(bx + Math.cos(a - 1.1) * 2.4)} ${n(by + Math.sin(a - 1.1) * 2.4)}"/>`);
        }
      }
      return out.join("");
    },
    (r) => {
      const d = 2 + r() * 1.5;
      return `<polygon points="12,4 19,12 12,20 5,12"/><polygon points="12,${n(8 + d * 0.4)} ${n(16 - d * 0.4)},12 12,${n(16 - d * 0.4)} ${n(8 + d * 0.4)},12"/>`;
    },
    (r) => {
      const h = 4 + r() * 2;
      return `<path d="M4.5 18L8.5 ${n(12 - h)}L12 18L15.5 ${n(9 - h * 0.4)}L19.5 18Z"/><line x1="4" y1="20.5" x2="20" y2="20.5"/>`;
    },
    (r) => {
      const s = 3 + r() * 2;
      return `<path d="M12 3L19 7V17L12 21L5 17V7Z"/><path d="M12 ${n(12 - s)}L${n(12 + s)} 12L12 ${n(12 + s)}L${n(12 - s)} 12Z"/>`;
    },
    (r) => {
      const shift = (r() - 0.5) * 2;
      return `<path d="M${n(12 + shift)} 3L17 11L11.5 21L7 12Z"/><path d="M4 7.5L7.5 10"/><path d="M16.5 14L20 16.5"/><line x1="12" y1="8" x2="12" y2="15"/>`;
    },
  ],
  shadow: [
    (r) => {
      const dir = r() > 0.5 ? 1 : -1;
      const x0 = 12 - dir * 3;
      const x1 = 12 + dir * 2;
      return `<path d="M${x0} 4A8 8 0 1 1 ${x0} 20A5.5 7 0 1 0 ${x0} 4Z"/><line x1="${x1}" y1="9" x2="${x1 + dir * 5}" y2="12"/><line x1="${x1}" y1="15" x2="${x1 + dir * 5}" y2="12"/>`;
    },
    (r) => {
      const s = 4 + r() * 1.5;
      return `<circle cx="12" cy="12" r="7.5" stroke-dasharray="6 3"/><polygon points="12,${n(12 - s)} ${n(12 + s * 0.8)},12 12,${n(12 + s)} ${n(12 - s * 0.8)},12"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>`;
    },
    (r) => {
      const w = 3 + r() * 2;
      return `<path d="M4.5 12L12 5L19.5 12L12 19Z"/><path d="M12 5L${n(12 + w)} 12L12 19"/><line x1="4.5" y1="12" x2="19.5" y2="12"/>`;
    },
    (r) => {
      const cut = 2 + r() * 2;
      return `<path d="M5 4H19L16 14L12 20L8 14Z"/><path d="M5 ${n(9 + cut)}H19"/><path d="M9.5 8L12 12L14.5 8"/>`;
    },
    (r) => {
      const spread = 2 + r() * 1.5;
      return `<path d="M4 18C7 10 9 7 12 4C15 7 17 10 20 18"/><path d="M8 ${n(18 - spread)}L12 10L16 ${n(18 - spread)}"/><path d="M5 18H19"/>`;
    },
    (r) => {
      const flip = r() > 0.5 ? 1 : -1;
      return `<path d="M4.5 7.5L12 4.5L19.5 7.5V16.5L12 19.5L4.5 16.5Z"/><path d="M${12 - flip * 4.5} 7.5L${12 + flip * 4.5} 16.5"/><circle cx="${12 + flip * 3}" cy="9.5" r="1.5" fill="currentColor" stroke="none"/>`;
    },
  ],
  nature: [
    (r) => {
      const bulge = 6.5 + r() * 2;
      return `<path d="M12 20V5"/><path d="M12 18C${n(12 - bulge)} 15 ${n(12 - bulge)} 8 12 4C${n(12 + bulge)} 8 ${n(12 + bulge)} 15 12 18Z"/><path d="M12 13L8.5 10.5M12 10L15.5 7.5"/>`;
    },
    (r) => {
      const turns = r() > 0.5 ? 1 : -1;
      const sx = (dx) => n(12 + dx * turns);
      return `<path d="M${sx(0)} 12H${sx(2.5)}V9.5H${sx(-2.5)}V15H${sx(5.5)}V6.5H${sx(-5.5)}V18H${sx(8)}V4"/>`;
    },
    (r) => {
      const h = 11 + r() * 2;
      return `<path d="M12 20V${n(20 - h)}"/><path d="M12 15L6 11V6L12 10L18 6V11Z"/><path d="M9 20H15"/>`;
    },
    (r) => {
      const r0 = 3 + r() * 1.2;
      return `<circle cx="12" cy="8.5" r="${n(r0)}"/><circle cx="8" cy="15" r="${n(r0)}"/><circle cx="16" cy="15" r="${n(r0)}"/><circle cx="12" cy="12.5" r="1.2" fill="currentColor" stroke="none"/>`;
    },
    (r) => {
      const spread = 5 + r() * 2;
      return `<path d="M12 4V13"/><path d="M12 13L${n(12 - spread)} 20"/><path d="M12 13L${n(12 + spread)} 20"/><path d="M12 13V20.5"/><path d="M7 9L12 5L17 9"/>`;
    },
    (r) => {
      const w = 5 + r() * 1.5;
      return `<path d="M12 3.5L${n(12 + w)} 9L${n(12 + w * 0.7)} 16.5L12 20.5L${n(12 - w * 0.7)} 16.5L${n(12 - w)} 9Z"/><path d="M8.5 11.5L12 15L15.5 11.5"/><line x1="12" y1="3.5" x2="12" y2="20.5"/>`;
    },
  ],
  holy: [
    (r) => {
      const arm = 2 + r() * 1;
      return `<path d="M${n(12 - arm)} 4H${n(12 + arm)}V${n(12 - arm)}H20V${n(12 + arm)}H${n(12 + arm)}V20H${n(12 - arm)}V${n(12 + arm)}H4V${n(12 - arm)}H${n(12 - arm)}Z"/>`;
    },
    (r) => {
      const long = 8.5 + r() * 1;
      const diag = 4.5 + r() * 1.2;
      return `<line x1="12" y1="${n(12 - long)}" x2="12" y2="${n(12 + long)}"/><line x1="${n(12 - long)}" y1="12" x2="${n(12 + long)}" y2="12"/><line x1="${n(12 - diag)}" y1="${n(12 - diag)}" x2="${n(12 + diag)}" y2="${n(12 + diag)}"/><line x1="${n(12 - diag)}" y1="${n(12 + diag)}" x2="${n(12 + diag)}" y2="${n(12 - diag)}"/><rect x="10" y="10" width="4" height="4" fill="currentColor" stroke="none"/>`;
    },
    (r) => {
      const gap = 3 + r() * 1;
      return `<circle cx="12" cy="12" r="${n(7 + gap * 0.4)}"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="3" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="21"/>`;
    },
    (r) => {
      const y = 7 + r() * 2;
      return `<path d="M4 ${n(y)}L12 13L20 ${n(y)}"/><path d="M4 ${n(y + 5.5)}L12 18.5L20 ${n(y + 5.5)}"/><line x1="12" y1="4" x2="12" y2="20"/>`;
    },
    (r) => {
      const w = 3.5 + r() * 1.5;
      return `<path d="M12 4L16 12L12 20L8 12Z"/><path d="M${n(12 - w - 3)} 7L${n(12 - w - 1)} 12L${n(12 - w - 3)} 17"/><path d="M${n(12 + w + 3)} 7L${n(12 + w + 1)} 12L${n(12 + w + 3)} 17"/>`;
    },
    (r) => {
      const inner = 4 + r() * 1.5;
      return `<rect x="5" y="5" width="14" height="14"/><path d="M12 ${n(12 - inner)}V${n(12 + inner)}M${n(12 - inner)} 12H${n(12 + inner)}"/>`;
    },
  ],
  physical: [
    (r) => {
      const dir = r() > 0.5 ? 1 : -1;
      const xA = 12 - dir * 6.5;
      const xB = 12 + dir * 6.5;
      return `<line x1="${xA}" y1="18.5" x2="${xB}" y2="4.5"/><path d="M${n(12 - dir * 4.5)} 12.5L${n(12 - dir * 0.5)} 16.5"/><line x1="${xA}" y1="18.5" x2="${n(12 - dir * 7.5)}" y2="19.5"/>`;
    },
    (r) => {
      const notch = r() > 0.5;
      return `<path d="M5.5 4.5H18.5V12.5L12 20L5.5 12.5Z"/>${notch ? `<path d="M12 4.5V20M5.5 10.5H18.5"/>` : `<path d="M9 9H15V13L12 16L9 13Z"/>`}`;
    },
    (r) => {
      const wide = 2 + r() * 2;
      return `<line x1="12" y1="3.5" x2="12" y2="20.5"/><path d="M12 5.5L${n(16 + wide)} 8L${n(15.5 + wide * 0.6)} 14L12 12.5"/><path d="M12 5.5L${n(8 - wide)} 8L${n(8.5 - wide * 0.6)} 14L12 12.5"/>`;
    },
    (r) => {
      const y = 7 + r() * 2;
      return `<line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/><line x1="12" y1="${n(y - 3)}" x2="12" y2="${n(24 - y + 3)}"/>`;
    },
    (r) => {
      const h = 4 + r() * 2;
      return `<rect x="6" y="4.5" width="12" height="${n(h + 2)}"/><line x1="12" y1="${n(h + 6.5)}" x2="12" y2="20.5"/><line x1="8" y1="20.5" x2="16" y2="20.5"/>`;
    },
    (r) => {
      const step = r() > 0.5 ? 2 : 0;
      return `<path d="M4.5 16L12 5L19.5 16"/><path d="M${n(7.5 + step * 0.3)} 19L12 11.5L${n(16.5 - step * 0.3)} 19"/><line x1="4.5" y1="19" x2="19.5" y2="19"/>`;
    },
  ],
  blood: [
    (r) => {
      const w = 5.5 + r() * 1.5;
      return `<path d="M12 4L${n(12 + w)} 14A${n(w)} ${n(w * 0.85)} 0 1 1 ${n(12 - w)} 14Z"/><line x1="12" y1="11" x2="12" y2="16"/>`;
    },
    (r) => {
      const gap = 2 + r() * 1.5;
      return `<path d="M${n(9 - gap * 0.4)} 5L${n(10.5 - gap * 0.2)} 19L${n(6.5 - gap * 0.3)} 11Z"/><path d="M${n(15 + gap * 0.4)} 5L${n(13.5 + gap * 0.2)} 19L${n(17.5 + gap * 0.3)} 11Z"/><line x1="4" y1="5" x2="20" y2="5"/>`;
    },
    (r) => {
      const spike = 4 + r() * 3;
      return `<path d="M3.5 12H7.5L9.5 ${n(12 - spike)}L12 ${n(12 + spike)}L14.5 ${n(12 - spike * 0.7)}L16.5 12H20.5"/>`;
    },
    (r) => {
      const depth = 3 + r() * 2;
      return `<path d="M5.5 6.5H18.5L15.5 ${n(10 + depth)}H8.5Z"/><line x1="12" y1="${n(10 + depth)}" x2="12" y2="19.5"/><line x1="8" y1="19.5" x2="16" y2="19.5"/>`;
    },
    (r) => {
      const d = 1.5 + r() * 1.5;
      return `<path d="M12 19.5L4.5 11.5V6.5H9.5L12 ${n(9.5 - d * 0.5)}L14.5 6.5H19.5V11.5Z"/><line x1="12" y1="12" x2="12" y2="16"/>`;
    },
    (r) => {
      const shift = r() > 0.5 ? 1 : -1;
      return `<path d="M${12 - shift * 3} 4.5V15.5L${12 + shift * 5} 19.5"/><path d="M${12 + shift * 5} 19.5L${12 + shift * 5} 13.5"/><path d="M${12 - shift * 6.5} 8H${12 + shift * 1}"/>`;
    },
  ],
};

const CORES = [
  () => "",
  () => "",
  () => `<rect x="10.75" y="10.75" width="2.5" height="2.5" fill="currentColor" stroke="none"/>`,
  () => `<polygon points="12,9.5 14.5,12 12,14.5 9.5,12" fill="currentColor" stroke="none"/>`,
  () => `<circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>`,
  () => `<line x1="10.5" y1="12" x2="13.5" y2="12"/>`,
];

const FRAMES = [
  () => "",
  () => "",
  () => `<path d="M3.5 7.5V3.5H7.5M16.5 3.5H20.5V7.5M20.5 16.5V20.5H16.5M7.5 20.5H3.5V16.5"/>`,
  () => `<path d="M3.5 9V3.5H9M15 20.5H20.5V15"/>`,
  () => `<line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/>`,
  () => `<rect x="3" y="3" width="2" height="2" fill="currentColor" stroke="none"/><rect x="19" y="19" width="2" height="2" fill="currentColor" stroke="none"/>`,
  () => `<path d="M3 12H5.5M18.5 12H21"/>`,
  () => `<line x1="4" y1="21" x2="20" y2="21"/>`,
];

export function gameIcon(seed, school) {
  const familyKey = school && MOTIFS[school] ? school : SCHOOLS[hashSeed(seed) % SCHOOLS.length];
  const rng = makeRng(hashSeed(`${familyKey}:${seed}`));
  const primary = pick(rng, MOTIFS[familyKey])(rng);
  const core = pick(rng, CORES)();
  const frame = pick(rng, FRAMES)();
  const flip = rng() > 0.72 ? ' transform="translate(24 0) scale(-1 1)"' : "";
  const rotRoll = rng();
  const rot = rotRoll > 0.88 ? ' transform="rotate(90 12 12)"' : rotRoll < 0.08 ? ' transform="rotate(-90 12 12)"' : "";
  const transform = flip || rot;
  return `<svg class="sd-game-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><g${transform}>${primary}${core}</g>${frame}</svg>`;
}
