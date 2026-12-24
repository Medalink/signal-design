import { linearColorReader } from "./linear-color.js";

const FIELD_SIZE = 13;
const ENEMY_SLOTS = 6;
const CHARGE_SLOTS = 8;
const BEAT_SLOTS = 6;
const JACOBI_ITERS = 18;
const DEFAULT_SIM_SIZE = 320;
const DEFAULT_CANVAS_SIZE = 1024;
const THREAT_RANGE = FIELD_SIZE * 0.75;
const CHARGE_SPACING = 0.57;
const TAU = Math.PI * 2;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const damp = (a, b, k, dt) => lerp(b, a, Math.exp(-k * dt));
const poolRadius = (hp) => 0.42 + 2.75 * Math.pow(Math.max(hp, 0), 0.85);
const wrapAngle = (a) => {
  let r = a;
  while (r > Math.PI) r -= TAU;
  while (r < -Math.PI) r += TAU;
  return r;
};

function createRng(initial = 109) {
  let s = initial;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function readPalette(canvas, options) {
  const read = linearColorReader(canvas);
  const custom = options?.colors || {};
  const accent = read(custom.own, "--sd-accent", [0.0, 0.665, 1.0]);
  const danger = read(custom.threat, "--sd-danger", [1.0, 0.06, 0.18]);
  const pending = read(custom.charge, "--sd-pending", [1.0, 0.489, 0.0]);

  return {
    pool: [
      Math.max(0, accent[0] * 0.6 + 0.02),
      Math.max(0, accent[1] * 0.51),
      Math.max(0, accent[2] * 0.62),
    ],
    edge: [
      Math.min(1, accent[0] + 0.24) * 1.9,
      Math.min(1, accent[1] * 0.95) * 1.9,
      Math.min(1, accent[2]) * 1.9,
    ],
    threat: [
      Math.max(0, danger[0] * 0.95),
      Math.max(0, danger[1] * 0.83),
      Math.max(0, danger[2] * 0.39),
    ],
    threatEdge: [
      Math.max(0, danger[0] * 2.4),
      Math.max(0, (danger[1] + 0.19) * 2.4),
      Math.max(0, (danger[2] + 0.028) * 2.4),
    ],
    charge: [
      Math.max(0, pending[0] * 1.5),
      Math.max(0, (pending[1] + 0.191) * 1.5),
      Math.max(0, (pending[2] + 0.24) * 1.5),
    ],
  };
}

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const GLSL_RAMP = `
float ramp(float from, float to, float v) {
  float t = clamp((v - from) / (to - from), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}`;

const GLSL_NOISE = `
float h31(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float n3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}`;

const SIM_HEAD = `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uPx, uHp, uTime, uDt, uJet;
uniform int uChargeCount;
uniform vec3 uEnemies[${ENEMY_SLOTS}];
uniform vec3 uCharges[${CHARGE_SLOTS}];
uniform vec4 uHit;
uniform vec2 uJetDir;
uniform vec4 uBeats[${BEAT_SLOTS}];
${GLSL_NOISE}
${GLSL_RAMP}
vec2 W(vec2 u) { return (u - 0.5) * ${FIELD_SIZE.toFixed(1)}; }
float rad() { return 0.42 + 2.75 * pow(max(uHp, 0.0), 0.85); }`;

const ADV_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel, uSrc;
uniform vec2 uShift;
uniform float uDt, uKeep;
void main() {
  vec2 p = vUv + uShift - texture(uVel, vUv).xy * uDt;
  outColor = texture(uSrc, p) * uKeep;
}`;

const FORCE_FRAG = `#version 300 es
uniform sampler2D uVel;
${SIM_HEAD}
void main() {
  vec2 p = W(vUv);
  vec2 f = vec2(0.0);
  float d = length(p);
  float R = rad();
  vec2 n = p / max(d, 0.001);
  float s = ramp(R * 0.5, R, d) * ramp(R * 2.4, R, d);
  float a = n3(vec3(n * 2.3, uTime * 0.35)) * 2.0 - 1.0;
  f += vec2(-n.y, n.x) * a * 2.4 * s;
  f -= n * (1.0 - uHp) * 1.5 * ramp(R * 0.8, R * 1.4, d) * (0.4 + n3(vec3(p * 1.4, uTime * 0.6)) * 1.4);
  f += n * uHp * 0.9 * ramp(R, 0.2, d);
  for (int i = 0; i < ${CHARGE_SLOTS}; i++) {
    if (i >= uChargeCount) break;
    vec2 q = p - uCharges[i].xy;
    float r = length(q);
    f += vec2(-q.y, q.x) * exp(-r * r * 22.0) * 40.0 * uCharges[i].z;
  }
  for (int i = 0; i < ${BEAT_SLOTS}; i++) {
    float bu = uBeats[i].y / uBeats[i].z;
    if (bu >= 1.0) continue;
    float R0 = uBeats[i].x * (1.0 - pow(1.0 - bu, 2.4));
    float e = d - R0;
    f += n * exp(-e * e * 26.0) * (1.0 - bu) * uBeats[i].w * 34.0;
  }
  vec2 h = p - uHit.xy * 0.35;
  f += uHit.xy * -9.0 * exp(-dot(h, h) * 2.2) * uHit.z;
  vec2 jf = uJetDir;
  vec2 jp = vec2(-jf.y, jf.x);
  float along = dot(p, jf);
  float across = dot(p, jp);
  f += jf * 22.0 * exp(-across * across * 22.0) * ramp(-1.7, -0.2, along) * ramp(3.5, 0.5, along) * uJet;
  vec2 cur = texture(uVel, vUv).xy;
  outColor = vec4(cur + f * uDt * 0.36, 0.0, 1.0);
}`;

const DIV_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform float uPx;
void main() {
  float l = texture(uVel, vUv - vec2(uPx, 0.0)).x;
  float r = texture(uVel, vUv + vec2(uPx, 0.0)).x;
  float b = texture(uVel, vUv - vec2(0.0, uPx)).y;
  float t = texture(uVel, vUv + vec2(0.0, uPx)).y;
  outColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;

const JAC_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uPres, uDiv;
uniform float uPx;
void main() {
  float l = texture(uPres, vUv - vec2(uPx, 0.0)).x;
  float r = texture(uPres, vUv + vec2(uPx, 0.0)).x;
  float b = texture(uPres, vUv - vec2(0.0, uPx)).x;
  float t = texture(uPres, vUv + vec2(0.0, uPx)).x;
  float d = texture(uDiv, vUv).x;
  outColor = vec4((l + r + b + t - d) * 0.25, 0.0, 0.0, 1.0);
}`;

const GRAD_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uPres, uVel;
uniform float uPx;
void main() {
  vec2 g = 0.5 * vec2(
    texture(uPres, vUv + vec2(uPx, 0.0)).x - texture(uPres, vUv - vec2(uPx, 0.0)).x,
    texture(uPres, vUv + vec2(0.0, uPx)).x - texture(uPres, vUv - vec2(0.0, uPx)).x
  );
  outColor = vec4(texture(uVel, vUv).xy - g, 0.0, 1.0);
}`;

const SEED_FRAG = `#version 300 es
${SIM_HEAD}
void main() {
  vec2 p = W(vUv);
  float d = length(p);
  float R = rad();
  float w = (n3(vec3(p * 1.7, uTime * 0.45)) - 0.5) * R * 0.35;
  float own = ramp(R * 1.04, R * 0.72, d + w);
  float foe = 0.0;
  for (int i = 0; i < ${ENEMY_SLOTS}; i++) {
    if (uEnemies[i].z <= 0.0) continue;
    vec2 k = p - uEnemies[i].xy;
    float fall = mix(1.3, 0.35, clamp(uEnemies[i].z - 1.0, 0.0, 1.0));
    foe += exp(-dot(k, k) * fall) * min(uEnemies[i].z, 1.0);
  }
  float outside = ramp(R * 0.96, R * 1.35, d + w);
  float push = (1.0 - uHp) * ramp(R * 3.4 + 0.4, R * 1.1, d);
  float g = clamp(outside * push * 1.6 + foe, 0.0, 1.0) * (1.0 - own * 0.85);
  outColor = vec4(own, g, 0.0, 1.0);
}`;

const DYE_FRAG = `#version 300 es
uniform sampler2D uSrc;
${SIM_HEAD}
void main() {
  vec2 p = W(vUv);
  vec4 c = texture(uSrc, vUv);
  float d = length(p);
  float R = rad();
  float w = (n3(vec3(p * 1.7, uTime * 0.45)) - 0.5) * R * 0.5;
  float inside = ramp(R * 0.82, R * 0.5, d + w);
  float outside = ramp(R * 1.02, R * 1.5, d + w);
  c.r += (1.0 - c.r) * inside * uDt * 3.4;
  c.r *= 1.0 - outside * uDt * 2.6;

  float foe = 0.0;
  for (int i = 0; i < ${ENEMY_SLOTS}; i++) {
    if (uEnemies[i].z <= 0.0) continue;
    vec2 k = p - uEnemies[i].xy;
    float fall = mix(1.3, 0.35, clamp(uEnemies[i].z - 1.0, 0.0, 1.0));
    foe += exp(-dot(k, k) * fall) * min(uEnemies[i].z, 1.0);
  }
  float push = (1.0 - uHp) * ramp(R * 3.4 + 0.4, R * 1.1, d);
  c.g += (1.0 - c.g) * min(1.0, outside * push * 1.6 + foe) * uDt * 2.4;
  c.g *= 1.0 - inside * uDt * 3.0;

  for (int i = 0; i < ${BEAT_SLOTS}; i++) {
    float bu = uBeats[i].y / uBeats[i].z;
    if (bu >= 1.0) continue;
    float R0 = uBeats[i].x * (1.0 - pow(1.0 - bu, 2.4));
    float e = d - R0;
    float k = exp(-e * e * 18.0) * (1.0 - bu) * uBeats[i].w * ramp(R * 1.45, R * 1.05, d);
    c.r += (1.0 - c.r) * k * uDt * 9.0;
    c.g *= 1.0 - min(1.0, k * uDt * 13.0);
  }
  c.g *= 1.0 - uDt * 0.25;
  vec2 h = p - uHit.xy * 0.55;
  c.g = max(c.g, exp(-dot(h, h) * 5.0) * uHit.z * 1.3);

  c.b *= 1.0 - uDt * 4.0;
  for (int i = 0; i < ${CHARGE_SLOTS}; i++) {
    if (i >= uChargeCount) break;
    vec2 k = p - uCharges[i].xy;
    float r = length(k);
    float a = atan(k.y, k.x);
    float g0 = uCharges[i].z;
    float sp = ramp(0.25, 0.8, sin(a * 2.0 - r * 20.0 + uTime * 6.0) * 0.5 + 0.5);
    float disk = ramp(0.27 * g0 + 0.02, 0.22 * g0, r);
    c.b = mix(c.b, max(sp * disk, ramp(0.03, 0.0, abs(r - 0.3)) * step(0.95, g0)), ramp(0.36, 0.33, r));
  }
  vec2 jf = uJetDir;
  vec2 jp = vec2(-jf.y, jf.x);
  float along = dot(p, jf);
  float across = dot(p, jp);
  c.b = max(c.b, uJet * exp(-across * across * 60.0) * ramp(-1.7, -1.0, along) * ramp(4.0, 1.0, along));
  outColor = c;
}`;

const SHOW_FRAG = `#version 300 es
precision highp float;
${GLSL_RAMP}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uDye;
uniform int uChargeCount;
uniform vec3 uEnemies[${ENEMY_SLOTS}];
uniform vec3 uCharges[${CHARGE_SLOTS}];
uniform vec4 uBeats[${BEAT_SLOTS}];
uniform float uHp, uEnergy, uShield, uDanger, uTime, uPulse, uReduced, uPeak;
uniform vec3 uPoolCol, uEdgeCol, uThreatCol, uThreatEdgeCol, uChargeCol;

float rad() { return 0.42 + 2.75 * pow(max(uHp, 0.0), 0.85); }

void main() {
  vec2 p = (vUv - 0.5) * ${FIELD_SIZE.toFixed(1)};
  float dd = length(p);
  float R = rad();
  float r, g, jetDye = 0.0;

  if (uReduced > 0.5) {
    float fwR = fwidth(dd) + 0.015;
    r = ramp(R + fwR, R - fwR, dd);
    float foe = 0.0;
    for (int i = 0; i < ${ENEMY_SLOTS}; i++) {
      if (uEnemies[i].z <= 0.0) continue;
      vec2 k = p - uEnemies[i].xy;
      float fall = mix(1.3, 0.35, clamp(uEnemies[i].z - 1.0, 0.0, 1.0));
      foe += exp(-dot(k, k) * fall) * min(uEnemies[i].z, 1.0);
    }
    float lostGround = (1.0 - uHp) * 1.6 * ramp(R * 3.4 + 0.4, R * 1.1, dd);
    g = clamp((foe + lostGround) * (1.0 - ramp(R + 0.15, R - 0.15, dd)), 0.0, 1.0);
  } else {
    vec4 c = texture(uDye, vUv);
    r = clamp(c.r, 0.0, 1.0);
    g = clamp(c.g, 0.0, 1.0);
    jetDye = clamp(c.b, 0.0, 1.0);
  }

  float shore = r - max(g, 0.7);
  float fw = fwidth(shore) + 0.004;
  float edge = ramp(fw * 2.2 + 0.02, 0.0, abs(shore)) * ramp(0.06, 0.4, r + g);
  float own = ramp(-0.02, 0.08, shore) * r;
  float foe = ramp(0.02, -0.08, shore) * g * uDanger;

  float ripple = uReduced > 0.5 ? 0.0 : 1.0;
  float band = 0.78 + 0.18 * ripple * sin(r * 18.0 - uTime * 1.2) * ramp(0.3, 0.9, r * (1.0 - r) * 4.0);
  float bf = 0.7 + 0.3 * ripple * sin(g * 20.0 + uTime * 1.5);

  float ring = 0.0;
  float wash = 0.0;
  float fl = 0.0;
  if (uReduced < 0.5) {
    for (int i = 0; i < ${BEAT_SLOTS}; i++) {
      float bu = uBeats[i].y / uBeats[i].z;
      if (bu >= 1.0) continue;
      float R0 = uBeats[i].x * (1.0 - pow(1.0 - bu, 2.4));
      float z = dd - R0;
      float k = (1.0 - bu) * (1.0 - bu * 0.3) * (0.55 + uBeats[i].w * 0.45);
      ring += exp(-z * z * 900.0) * k;
      wash += (z < 0.0 ? exp(z * 2.3) : 0.0) * k;
      fl += exp(-z * z * 7.0) * k;
    }
  }

  float energyLight = mix(0.55, 1.0, clamp(uEnergy, 0.0, 1.0));
  vec3 beatCol = mix(uEdgeCol, uThreatEdgeCol, ramp(0.42, 0.14, uHp));
  vec3 shoreCol = mix(uEdgeCol, uThreatEdgeCol, ramp(0.35, 0.1, uHp));

  vec3 o = uPoolCol * own * band * energyLight * mix(0.5, 0.85, clamp(wash, 0.0, 1.0))
         + uThreatCol * foe * bf * 0.62;
  o += shoreCol * edge * (0.7 + uPulse + fl * 2.6);
  o += beatCol * (ring * 1.7 * (own + 0.12 * foe) + wash * 0.2 * own);

  float shieldEdge = 0.0;
  if (uShield > 0.005) {
    float shieldR = R + 0.36 + clamp(uShield, 0.0, 1.0) * 0.38;
    float fwS = fwidth(dd) + 0.004;
    shieldEdge = ramp(fwS * 1.4 + 0.022, 0.0, abs(dd - shieldR)) * ramp(0.01, 0.08, uShield);
    o += mix(uEdgeCol, vec3(0.95, 0.98, 1.0), 0.5) * shieldEdge * 0.7;
  }

  float sp = 0.0;
  float px = fwidth(dd);
  float spTime = uReduced > 0.5 ? 0.0 : uTime * 5.0;
  for (int i = 0; i < ${CHARGE_SLOTS}; i++) {
    if (i >= uChargeCount) break;
    vec2 k = p - uCharges[i].xy;
    float d = length(k);
    float z = uCharges[i].z;
    float a = atan(k.y, k.x);
    float sr = 0.27 * max(z, 0.3);
    float wv = sin(a * 3.0 + d * 26.0 - spTime);
    float f2 = fwidth(wv);
    float ready = ramp(0.9, 0.97, z);
    float arms = ramp(-f2, f2, wv - 0.15) * ramp(sr, sr - 0.02, d) * ramp(0.035, 0.06, d);
    sp = max(sp, max(arms * mix(0.45, 1.0, ready), max(ramp(0.008 + px, 0.006, abs(d - 0.29)) * mix(0.4, 1.0, ready), ramp(0.045, 0.035, d) * ready)));
  }
  float chargeMask = max(sp, jetDye * 0.22);
  o = mix(o, uChargeCol * mix(0.35, 1.6, sp), chargeMask);

  float f = ramp(${(FIELD_SIZE * 0.5).toFixed(1)}, ${(FIELD_SIZE * 0.5 - 1.2).toFixed(1)}, dd);
  float cover = clamp((own * 0.56 + foe * 0.6) * f + max(sp, jetDye * 0.22) * 0.8 * f, 0.0, 0.9);
  vec3 light = min(o * f / uPeak, 1.0);
  float alpha = max(cover, max(light.r, max(light.g, light.b)));
  vec3 straight = light / max(alpha, 0.001);
  vec3 encoded = mix(straight * 12.92, 1.055 * pow(max(straight, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, straight));
  outColor = vec4(encoded * alpha, alpha);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || "shader compile failed";
    gl.deleteShader(sh);
    throw new Error(log);
  }
  return sh;
}

function link(gl, vs, fragSrc) {
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || "program link failed";
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  const uniforms = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (!info) continue;
    const name = info.name.replace(/\[0\]$/, "");
    uniforms[name] = gl.getUniformLocation(prog, name);
  }
  return { prog, u: uniforms };
}

function createTarget(gl, n) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.HALF_FLOAT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    return null;
  }
  return { tex, fb };
}

export function createLivingGround(canvas, options = {}) {
  if (!canvas || typeof canvas.getContext !== "function") return null;

  let gl = null;
  try {
    gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  if (!gl) return null;

  const hasFloat = Boolean(gl.getExtension("EXT_color_buffer_float"));
  const hasHalfFloat = Boolean(gl.getExtension("EXT_color_buffer_half_float"));
  if (!hasFloat && !hasHalfFloat) return null;
  gl.getExtension("OES_texture_half_float_linear");

  const simSize = Math.max(128, Math.min(512, Math.round(options.simSize || DEFAULT_SIM_SIZE)));
  const px = 1 / simSize;
  const peak = Number.isFinite(options.peak) ? clamp(options.peak, 1, 16) : 1;
  const reducedQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const wantsReduced = () => (options.reducedMotion !== undefined ? Boolean(options.reducedMotion) : Boolean(reducedQuery?.matches));
  let reduced = wantsReduced();

  const untouched = canvas.width === 300 && canvas.height === 150;
  const initialPx = Math.max(64, Math.round(options.pixelSize || (untouched ? 0 : canvas.width) || DEFAULT_CANVAS_SIZE));
  if (canvas.width !== initialPx || canvas.height !== initialPx) {
    canvas.width = initialPx;
    canvas.height = initialPx;
  }

  let advProg = null;
  let forceProg = null;
  let divProg = null;
  let jacProg = null;
  let gradProg = null;
  let seedProg = null;
  let dyeProg = null;
  let showProg = null;
  let quadBuf = null;
  let vao = null;
  let vel = [];
  let pres = [];
  let dye = [];
  let div = null;
  let programs = [];
  let targets = [];

  function release() {
    for (const t of targets) {
      gl.deleteFramebuffer(t.fb);
      gl.deleteTexture(t.tex);
    }
    for (const p of programs) gl.deleteProgram(p.prog);
    gl.deleteBuffer(quadBuf);
    gl.deleteVertexArray(vao);
    targets = [];
    programs = [];
  }

  function build() {
    let vs = null;
    const program = (source) => {
      const p = link(gl, vs, source);
      programs.push(p);
      return p;
    };
    const target = () => {
      const t = createTarget(gl, simSize);
      if (!t) throw new Error("Half-float render targets are unavailable");
      targets.push(t);
      return t;
    };
    try {
      vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
      advProg = program(ADV_FRAG);
      forceProg = program(FORCE_FRAG);
      divProg = program(DIV_FRAG);
      jacProg = program(JAC_FRAG);
      gradProg = program(GRAD_FRAG);
      seedProg = program(SEED_FRAG);
      dyeProg = program(DYE_FRAG);
      showProg = program(SHOW_FRAG);
      vel = [target(), target()];
      pres = [target(), target()];
      dye = [target(), target()];
      div = target();
    } catch {
      release();
      return false;
    } finally {
      gl.deleteShader(vs);
    }

    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    return true;
  }

  if (!build()) return null;

  const rng = createRng(109);
  let palette = readPalette(canvas, options);

  const enemyData = new Float32Array(ENEMY_SLOTS * 3);
  const enemyScore = new Float32Array(ENEMY_SLOTS);
  const chargeData = new Float32Array(CHARGE_SLOTS * 3);
  const chargeZ = new Float32Array(CHARGE_SLOTS);
  const beatData = new Float32Array(BEAT_SLOTS * 4);
  for (let i = 0; i < BEAT_SLOTS; i++) {
    beatData[i * 4 + 1] = 9;
    beatData[i * 4 + 2] = 1;
  }
  const hitData = new Float32Array(4);
  const jetDirData = new Float32Array([0, 1]);

  let destroyed = false;
  let lost = false;
  let primed = false;
  let lastNow = null;
  let simTime = 0;
  let targetHp = 1;
  let shownHp = 1;
  let shownEnergy = 1;
  let shownShield = 0;
  let shownDanger = 1;
  let shownHeading = 0;
  let chargeCount = 3;
  let beatIdx = 0;
  let nextBeat = 0.3;
  let doubleBeat = 0;
  let flash = 0;
  let jet = 0;
  let shiftX = 0;
  let shiftY = 0;

  const swap = (pair) => {
    const tmp = pair[0];
    pair[0] = pair[1];
    pair[1] = tmp;
  };

  function clearTarget(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, simSize, simSize);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function clearSim() {
    clearTarget(vel[0]);
    clearTarget(vel[1]);
    clearTarget(pres[0]);
    clearTarget(pres[1]);
    clearTarget(dye[0]);
    clearTarget(dye[1]);
    clearTarget(div);
  }

  function triggerBeat(reach, force, hpFrac) {
    const R = poolRadius(hpFrac);
    const base = beatIdx * 4;
    beatData[base] = R * 1.3 * reach;
    beatData[base + 1] = 0;
    beatData[base + 2] = 0.7 + hpFrac * 0.75;
    beatData[base + 3] = force;
    beatIdx = (beatIdx + 1) % BEAT_SLOTS;
    flash = 1;
  }

  function syncCharges(count, maxCount, dt, snap) {
    const clampedMax = Math.round(clamp(maxCount, 0, CHARGE_SLOTS));
    chargeCount = clampedMax;
    const ch = clamp(Number.isFinite(count) ? count : 0, 0, clampedMax);
    const full = Math.floor(ch + 1e-6);
    const part = full >= clampedMax ? 0 : clamp(ch - full, 0, 1);

    const cosH = Math.cos(-shownHeading);
    const sinH = Math.sin(-shownHeading);
    const columns = clampedMax <= 4 ? 4 : Math.ceil(clampedMax / 2);

    for (let i = 0; i < clampedMax; i++) {
      const column = i % columns;
      const row = Math.floor(i / columns);
      const lx = 0.88 + column * CHARGE_SPACING;
      const ly = 0.5 + column * 0.06 - row * 0.62;
      const bi = i * 3;
      chargeData[bi] = lx * cosH - ly * sinH;
      chargeData[bi + 1] = lx * sinH + ly * cosH;
      const target = i < full ? 1 : i === full ? part * 0.45 + flash * 0.12 : 0;
      chargeZ[i] = snap ? target : damp(chargeZ[i], target, 8, dt);
      chargeData[bi + 2] = chargeZ[i];
    }
  }

  function syncThreats(threats) {
    enemyData.fill(0);
    enemyScore.fill(0);
    if (!threats) return;
    for (const threat of threats) {
      if (!threat) continue;
      const { x, y, weight = 1 } = threat;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !(weight > 0)) continue;
      const distanceSq = x * x + y * y;
      if (distanceSq > THREAT_RANGE * THREAT_RANGE) continue;
      let slot = 0;
      for (let i = 1; i < ENEMY_SLOTS; i++) if (enemyScore[i] < enemyScore[slot]) slot = i;
      const score = weight / (1 + distanceSq);
      if (score <= enemyScore[slot]) continue;
      enemyScore[slot] = score;
      enemyData[slot * 3] = x;
      enemyData[slot * 3 + 1] = y;
      enemyData[slot * 3 + 2] = Math.min(weight, 2);
    }
  }

  function uploadSimUniforms(p, stepDt) {
    const u = p.u;
    if (u.uPx) gl.uniform1f(u.uPx, px);
    if (u.uHp) gl.uniform1f(u.uHp, shownHp);
    if (u.uTime) gl.uniform1f(u.uTime, simTime);
    if (u.uDt) gl.uniform1f(u.uDt, stepDt);
    if (u.uJet) gl.uniform1f(u.uJet, jet);
    if (u.uChargeCount) gl.uniform1i(u.uChargeCount, chargeCount);
    if (u.uEnemies) gl.uniform3fv(u.uEnemies, enemyData);
    if (u.uCharges) gl.uniform3fv(u.uCharges, chargeData);
    if (u.uHit) gl.uniform4fv(u.uHit, hitData);
    if (u.uJetDir) gl.uniform2fv(u.uJetDir, jetDirData);
    if (u.uBeats) gl.uniform4fv(u.uBeats, beatData);
  }

  function drawQuad() {
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function bindTex(unit, loc, tex) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  function simStep(stepDt, sx, sy) {
    const dt = Math.min(stepDt, 1 / 40);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, simSize, simSize);

    gl.useProgram(advProg.prog);
    bindTex(0, advProg.u.uVel, vel[0].tex);
    bindTex(1, advProg.u.uSrc, vel[0].tex);
    gl.uniform2f(advProg.u.uShift, sx, sy);
    gl.uniform1f(advProg.u.uDt, dt);
    gl.uniform1f(advProg.u.uKeep, Math.exp(-dt * 0.9));
    gl.bindFramebuffer(gl.FRAMEBUFFER, vel[1].fb);
    drawQuad();
    swap(vel);

    gl.useProgram(forceProg.prog);
    bindTex(0, forceProg.u.uVel, vel[0].tex);
    uploadSimUniforms(forceProg, dt);
    gl.bindFramebuffer(gl.FRAMEBUFFER, vel[1].fb);
    drawQuad();
    swap(vel);

    gl.useProgram(divProg.prog);
    bindTex(0, divProg.u.uVel, vel[0].tex);
    gl.uniform1f(divProg.u.uPx, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, div.fb);
    drawQuad();

    gl.useProgram(jacProg.prog);
    bindTex(1, jacProg.u.uDiv, div.tex);
    gl.uniform1f(jacProg.u.uPx, px);
    for (let i = 0; i < JACOBI_ITERS; i++) {
      bindTex(0, jacProg.u.uPres, pres[0].tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pres[1].fb);
      drawQuad();
      swap(pres);
    }

    gl.useProgram(gradProg.prog);
    bindTex(0, gradProg.u.uPres, pres[0].tex);
    bindTex(1, gradProg.u.uVel, vel[0].tex);
    gl.uniform1f(gradProg.u.uPx, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, vel[1].fb);
    drawQuad();
    swap(vel);

    gl.useProgram(advProg.prog);
    bindTex(0, advProg.u.uVel, vel[0].tex);
    bindTex(1, advProg.u.uSrc, dye[0].tex);
    gl.uniform2f(advProg.u.uShift, sx, sy);
    gl.uniform1f(advProg.u.uDt, dt);
    gl.uniform1f(advProg.u.uKeep, 1.0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye[1].fb);
    drawQuad();
    swap(dye);

    gl.useProgram(dyeProg.prog);
    bindTex(0, dyeProg.u.uSrc, dye[0].tex);
    uploadSimUniforms(dyeProg, dt);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye[1].fb);
    drawQuad();
    swap(dye);
  }

  function prime(hp, energy, shield, heading, charges, maxCharges, threats) {
    shownHp = hp;
    shownEnergy = energy;
    shownShield = shield;
    shownHeading = heading;
    clearSim();
    for (let i = 0; i < BEAT_SLOTS; i++) {
      beatData[i * 4 + 1] = 9;
      beatData[i * 4 + 2] = 1;
      beatData[i * 4 + 3] = 0;
    }
    hitData.fill(0);
    jet = 0;
    flash = 0;
    doubleBeat = 0;
    nextBeat = simTime + 0.3;
    syncThreats(threats);
    syncCharges(charges, maxCharges, 1 / 40, true);

    gl.disable(gl.BLEND);
    gl.viewport(0, 0, simSize, simSize);
    gl.useProgram(seedProg.prog);
    uploadSimUniforms(seedProg, 1 / 40);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye[0].fb);
    drawQuad();

    for (let i = 0; i < 40; i++) {
      simTime += 1 / 40;
      simStep(1 / 40, 0, 0);
    }
    primed = true;
  }

  function drawDisplay() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(showProg.prog);
    bindTex(0, showProg.u.uDye, dye[0].tex);
    gl.uniform1i(showProg.u.uChargeCount, chargeCount);
    gl.uniform3fv(showProg.u.uEnemies, enemyData);
    gl.uniform3fv(showProg.u.uCharges, chargeData);
    gl.uniform4fv(showProg.u.uBeats, beatData);
    gl.uniform1f(showProg.u.uHp, shownHp);
    gl.uniform1f(showProg.u.uEnergy, shownEnergy);
    gl.uniform1f(showProg.u.uShield, shownShield);
    gl.uniform1f(showProg.u.uDanger, shownDanger);
    gl.uniform1f(showProg.u.uTime, simTime);
    const pulse = reduced ? 0 : smooth(0.3, 0.1, shownHp) * (0.5 + 0.5 * Math.sin(simTime * TAU)) * 1.5;
    gl.uniform1f(showProg.u.uPulse, pulse);
    gl.uniform1f(showProg.u.uReduced, reduced ? 1 : 0);
    gl.uniform1f(showProg.u.uPeak, peak);
    gl.uniform3fv(showProg.u.uPoolCol, palette.pool);
    gl.uniform3fv(showProg.u.uEdgeCol, palette.edge);
    gl.uniform3fv(showProg.u.uThreatCol, palette.threat);
    gl.uniform3fv(showProg.u.uThreatEdgeCol, palette.threatEdge);
    gl.uniform3fv(showProg.u.uChargeCol, palette.charge);
    drawQuad();
  }

  function render(state, now) {
    if (destroyed || lost || !state) return;
    reduced = wantsReduced();

    const hp = clamp(Number.isFinite(state.health) ? state.health : 1, 0, 1);
    const energy = clamp(Number.isFinite(state.energy) ? state.energy : 1, 0, 1);
    const shield = clamp(Number.isFinite(state.shield) ? state.shield : 0, 0, 1);
    const danger = clamp(Number.isFinite(state.danger) ? state.danger : 1, 0, 1);
    const threats = danger > 0 ? state.threats : null;
    const heading = Number.isFinite(state.heading) ? state.heading : 0;
    const charges = Number.isFinite(state.charges) ? state.charges : 0;
    const maxCharges = Number.isFinite(state.maxCharges) ? state.maxCharges : 3;
    const tNow = Number.isFinite(now) ? now : performance.now() / 1000;
    targetHp = hp;

    let dt = 0;
    let jumped = false;
    if (lastNow === null) {
      jumped = true;
    } else if (tNow < lastNow || tNow - lastNow > 0.5) {
      jumped = true;
    } else {
      dt = tNow - lastNow;
    }
    lastNow = tNow;

    if (state.moved && Number.isFinite(state.moved.x) && Number.isFinite(state.moved.y)) {
      const dist = Math.hypot(state.moved.x, state.moved.y);
      if (dist > 4.5) {
        jumped = true;
        shiftX = 0;
        shiftY = 0;
      } else {
        shiftX = state.moved.x / FIELD_SIZE;
        shiftY = state.moved.y / FIELD_SIZE;
      }
    } else {
      shiftX = 0;
      shiftY = 0;
    }

    gl.bindVertexArray(vao);
    syncThreats(threats);

    if (reduced) {
      shownHp = hp;
      shownEnergy = energy;
      shownShield = shield;
      shownDanger = danger;
      shownHeading = heading;
      flash = 0;
      syncCharges(charges, maxCharges, 0, true);
      primed = false;
      drawDisplay();
      return;
    }

    if (!primed || jumped) {
      shownDanger = danger;
      prime(hp, energy, shield, heading, charges, maxCharges, threats);
      drawDisplay();
      return;
    }

    if (dt <= 0) {
      drawDisplay();
      return;
    }

    simTime += dt;
    shownHp = damp(shownHp, hp, 7, dt);
    shownEnergy = damp(shownEnergy, energy, 6, dt);
    shownShield = damp(shownShield, shield, 6, dt);
    shownDanger = damp(shownDanger, danger, 5, dt);
    shownHeading += wrapAngle(heading - shownHeading) * (1 - Math.exp(-8 * dt));

    flash = damp(flash, 0, 5, dt);

    if (nextBeat - simTime > 3) nextBeat = simTime;
    if (simTime >= nextBeat) {
      triggerBeat(1, 0.35 + hp * 0.75, hp);
      const jitter = hp < 0.22 ? 1 + (rng() - 0.5) * 0.45 : 1;
      nextBeat = simTime + (0.38 + Math.pow(hp, 0.8) * 1.25) * jitter;
      if (hp < 0.55) doubleBeat = simTime + 0.16;
    }
    if (doubleBeat && simTime >= doubleBeat) {
      triggerBeat(0.85, 0.3, hp);
      doubleBeat = 0;
    }
    for (let i = 0; i < BEAT_SLOTS; i++) {
      beatData[i * 4 + 1] += dt;
    }

    syncCharges(charges, maxCharges, dt, false);
    simStep(dt, shiftX, shiftY);
    hitData[2] = damp(hitData[2], 0, 7, dt);
    jet = damp(jet, 0, 4, dt);
    drawDisplay();
  }

  const finiteOr = (value, fallback) => (Number.isFinite(value) ? value : fallback);

  function hit({ angle, amount } = {}) {
    if (destroyed || reduced) return;
    const a = finiteOr(angle, 0);
    hitData[0] = Math.sin(a);
    hitData[1] = Math.cos(a);
    hitData[2] = clamp(0.8 + finiteOr(amount, 0.2), 0.8, 1.3);
    nextBeat = Math.min(nextBeat, simTime + 0.3);
  }

  function heal({ amount } = {}) {
    if (destroyed || reduced) return;
    const healed = clamp(finiteOr(amount, 0.35));
    triggerBeat(1.5, clamp(1.4 + healed * 2.3, 1.4, 2.6), clamp(targetHp + healed));
    nextBeat = simTime + 0.6;
  }

  function spend({ angle } = {}) {
    if (destroyed || reduced) return;
    const a = finiteOr(angle, shownHeading);
    jetDirData[0] = Math.sin(a);
    jetDirData[1] = Math.cos(a);
    jet = 1;
    triggerBeat(1.1, 1.0, targetHp);
  }

  function refreshColors() {
    palette = readPalette(canvas, options);
  }

  function onContextLost(event) {
    event.preventDefault();
    lost = true;
  }

  function onContextRestored() {
    programs = [];
    targets = [];
    gl.getExtension("EXT_color_buffer_float");
    gl.getExtension("EXT_color_buffer_half_float");
    primed = false;
    lost = !build();
  }

  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  function resize(sizePx) {
    if (destroyed) return;
    const next = Math.max(64, Math.round(sizePx));
    if (canvas.width !== next || canvas.height !== next) {
      canvas.width = next;
      canvas.height = next;
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    release();
  }

  return {
    render,
    hit,
    heal,
    spend,
    size: FIELD_SIZE,
    peak,
    get beat() {
      return reduced ? 0 : flash;
    },
    refreshColors,
    resize,
    destroy,
  };
}
