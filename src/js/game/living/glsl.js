export const SLOTS = 8;
export const DESIGN_ASPECT = 1.5;

export const PALETTE = [
  "OWN", "OWN_EDGE", "BAD", "BAD_EDGE", "GOLD", "GOLD_EDGE", "GOOD", "GOOD_EDGE",
  "LOW", "EMBER", "FIRE", "HOT", "EPIC", "LEGEND", "PLAIN",
];

export const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uTime, uPx, uAspect, uFit;
uniform vec4 uMain[3], uA[${SLOTS}], uB[${SLOTS}];
uniform vec3 uPalette[${PALETTE.length}];
uniform sampler2D uHeights;
${PALETTE.map((name, i) => `#define ${name} uPalette[${i}]`).join("\n")}
#define TAU 6.2831853

float cover = 0.0;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p + 1e-4), f = max(p - i, 0.0);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) { return noise(p) * 0.54 + noise(p * 2.03 + 7.1) * 0.28 + noise(p * 4.1 + 3.7) * 0.18; }
float sq(float v) { return v * v; }
float ramp(float from, float to, float v) {
  float t = clamp((v - from) / (to - from), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
vec2 toward(float a) { return vec2(sin(a), cos(a)); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float inside(float d) { return ramp(uPx, -uPx, d); }
float segment(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, e = b - a;
  return length(q - e * clamp(dot(q, e) / max(dot(e, e), 1e-5), 0.0, 1.0));
}
float arc(vec2 p, float r, float from, float len) {
  if (mod(atan(p.x, p.y) - from, TAU) < len) return abs(length(p) - r);
  return min(length(p - toward(from) * r), length(p - toward(from + len) * r));
}
float blend(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
void paint(inout vec3 o, vec3 color, float amount) {
  o = mix(o, color, amount);
  cover = max(cover, amount);
}
void line(inout vec3 o, float d, vec3 color, float width, float glow) {
  float a = abs(d);
  o += color * (inside(a - width) * 1.5 + glow * (exp(-a * 34.0) * 0.9 + exp(-a * 9.0) * 0.16));
}
vec3 water(vec2 p, vec3 color, float seed) {
  vec2 warp = vec2(noise(vec3(p * 2.1, uTime * 0.22 + seed)), noise(vec3(p * 2.1 + 9.0, uTime * 0.2 + seed))) - 0.5;
  float m = fbm(vec3(p * 2.4 + warp * 2.6, uTime * 0.13 + seed));
  return color * (0.30 + 1.25 * m * m + 0.35 * ramp(0.58, 0.75, m));
}
void pool(inout vec3 o, vec2 p, float d, vec3 fill, vec3 edge, float seed, float light) {
  paint(o, water(p, fill, seed) * light * (1.0 + 1.3 * exp(min(d, 0.0) * 22.0)), inside(d) * 0.97);
  line(o, d, edge * light, 0.0055, 0.3);
}
float wobble(vec2 q, float seed, float amount) {
  vec2 n = q / max(length(q), 1e-3);
  return (noise(vec3(n * 1.5 + seed * 5.3, uTime * 0.55 + seed)) - 0.5) * amount
       + (noise(vec3(n * 3.6 + seed, uTime * 0.9)) - 0.5) * amount * 0.4;
}
float beat(float l, float r, float phase) {
  float z = l - r * (1.0 - pow(1.0 - phase, 2.4));
  return (exp(-z * z * 2600.0) + 0.22 * exp(-z * z * 90.0)) * (1.0 - phase);
}
`;

const TAIL = `
void main() {
  vec3 o = vec3(0.0);
  scene((vUv * 2.0 - 1.0) * vec2(uAspect, 1.0) / uFit, o);
  o = max(o, 0.0);
  float peak = max(o.r, max(o.g, o.b));
  o = mix(o / (1.0 + max(peak - 0.75, 0.0)), 1.0 - exp(-o * 1.2), 0.35);
  vec3 encoded = pow(o, vec3(1.0 / 2.2));
  float alpha = clamp(max(cover, max(encoded.r, max(encoded.g, encoded.b))), 0.0, 1.0);
  float dither = (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
  outColor = vec4(clamp(encoded + dither * alpha, 0.0, alpha), alpha);
}`;

export const fragment = (scene) => HEAD + scene + TAIL;
