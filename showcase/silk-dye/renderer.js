import { openWebGL2 } from "../../src/js/game/webgl.js";
import { createColorParser, mixRgbArr, readThemePalette } from "../game/world-theme.js";
import { raycastCloth, rodHeight, surfacePoint } from "./cloth.js";

const CLOTH_VS = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec2 aUv;
uniform mat4 uViewProj;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUv;
void main() {
  vWorld = aPos;
  vNormal = aNormal;
  vUv = aUv;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const CLOTH_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUv;
uniform sampler2D uFront;
uniform sampler2D uBack;
uniform sampler2D uWet;
uniform vec3 uLight;
uniform vec3 uEye;
uniform vec3 uAmbient;
uniform vec3 uGround;
uniform vec3 uAccent;
uniform vec3 uPending;
uniform vec2 uSizeCm;
uniform float uTranslucency;
uniform float uLuster;
uniform float uHeat;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 albedo = gl_FrontFacing ? texture(uFront, vUv) : texture(uBack, vUv);
  if (albedo.a < 0.5) discard;
  vec4 wet = texture(uWet, vUv);
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 L = normalize(uLight);
  vec3 V = normalize(uEye - vWorld);
  vec2 cm = vUv * uSizeCm;
  vec2 threads = cm * vec2(18.0, 22.0);
  float fade = clamp(1.4 - 2.2 * max(fwidth(threads.x), fwidth(threads.y)), 0.0, 1.0);
  float weave = 1.0 + fade * 0.035 * (sin(threads.x * 6.2831) * 0.6 + sin(threads.y * 6.2831) * 0.4);
  float slub = 0.985 + 0.03 * hash(floor(cm * vec2(2.0, 9.0)));
  vec3 base = albedo.rgb * weave * slub;
  float diffuse = max(dot(n, L), 0.0);
  float through = max(dot(-n, L), 0.0) * uTranslucency * 0.55;
  vec3 color = base * (uAmbient + vec3(0.92) * diffuse) + base * through + base * uGround * 0.12 * (1.0 - wet.r * 0.4);
  vec3 H = normalize(L + V);
  float glossy = 0.06 + 0.12 * uLuster + 0.55 * wet.g + 0.18 * wet.r + 0.35 * wet.b;
  float spec = pow(max(dot(n, H), 0.0), mix(28.0, 110.0, max(wet.r, wet.b))) * glossy;
  float sheen = pow(1.0 - max(dot(n, V), 0.0), 4.0) * uLuster * 0.35;
  color += vec3(spec + sheen * (1.0 - wet.r * 0.5));
  float crystal = step(0.82, hash(floor(cm * 9.0))) * wet.a;
  color = mix(color, vec3(0.96), crystal * 0.7);
  if (uHeat > 0.5) {
    vec3 heat = mix(uAccent, uPending, clamp(wet.g * 2.0, 0.0, 1.0));
    color = mix(color, heat, clamp(wet.r * 0.7 + wet.g, 0.0, 0.85));
  }
  outColor = vec4(pow(max(color, 0.0), vec3(1.0 / 2.2)), 1.0);
}`;

const TABLE_VS = `#version 300 es
in vec3 aPos;
uniform mat4 uViewProj;
out vec3 vWorld;
void main() {
  vWorld = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const TABLE_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
uniform vec3 uTable;
uniform vec3 uLine;
uniform vec4 uShadowBox;
uniform vec2 uShadowSoft;
uniform vec3 uEye;
out vec4 outColor;
float grid(vec2 p, float step) {
  vec2 g = abs(fract(p / step - 0.5) - 0.5) / fwidth(p / step);
  return 1.0 - clamp(min(g.x, g.y), 0.0, 1.0);
}
void main() {
  vec2 p = vWorld.xy;
  float fine = grid(p, 1.0) * 0.05;
  float coarse = grid(p, 10.0) * 0.14;
  float distanceFade = clamp(1.0 - length(p) / 420.0, 0.0, 1.0);
  vec3 color = mix(uTable, uLine, (fine + coarse) * distanceFade);
  vec2 c = (uShadowBox.xy + uShadowBox.zw) * 0.5;
  vec2 half_ = (uShadowBox.zw - uShadowBox.xy) * 0.5;
  vec2 q = abs(p - c) - half_;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float shadow = 1.0 - smoothstep(-uShadowSoft.x * 0.5, uShadowSoft.x, d);
  color *= 1.0 - shadow * uShadowSoft.y;
  float fog = clamp(length(p) / 520.0, 0.0, 1.0);
  outColor = vec4(pow(max(mix(color, uTable * 0.92, fog), 0.0), vec3(1.0 / 2.2)), 1.0);
}`;

const PROP_VS = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
uniform mat4 uViewProj;
out vec3 vNormal;
void main() {
  vNormal = aNormal;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const PROP_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uColor;
uniform vec3 uLight;
uniform vec3 uAmbient;
out vec4 outColor;
void main() {
  float d = max(dot(normalize(vNormal), normalize(uLight)), 0.0);
  outColor = vec4(pow(uColor * (uAmbient + 0.8 * d), vec3(1.0 / 2.2)), 1.0);
}`;

const linear = (rgb) => rgb.map((c) => Math.pow(c / 255, 2.2));
const tableRgb = (p) => (p.isLight ? mixRgbArr(p.tone1, p.fgSubtle, 0.14) : mixRgbArr(p.tone1, p.tone2, 0.6));

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

function lookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1,
  ]);
}

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    out[c * 4 + r] = s;
  }
  return out;
}

function invert(m) {
  const inv = new Float32Array(16);
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  inv[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  inv[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  inv[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  inv[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  inv[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  inv[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  inv[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  inv[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  inv[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  inv[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  inv[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  inv[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  inv[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  inv[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  inv[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  inv[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return inv;
}

function transform(m, p) {
  const x = p[0], y = p[1], z = p[2];
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
}

function box(out, min, max) {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  const faces = [
    [[0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    [[0, 0, -1], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]],
    [[1, 0, 0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]],
    [[-1, 0, 0], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]],
    [[0, 1, 0], [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]],
    [[0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
  ];
  for (const [n, a, b, c, d] of faces) for (const p of [a, b, c, a, c, d]) out.push(...p, ...n);
}

function cylinderX(out, x0, x1, y, z, r, segments = 18) {
  for (let s = 0; s < segments; s++) {
    const a0 = (s / segments) * Math.PI * 2, a1 = ((s + 1) / segments) * Math.PI * 2;
    const p = (a, x) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r];
    const n = (a) => [0, Math.cos(a), Math.sin(a)];
    for (const [pt, nn] of [[p(a0, x0), n(a0)], [p(a0, x1), n(a0)], [p(a1, x1), n(a1)], [p(a0, x0), n(a0)], [p(a1, x1), n(a1)], [p(a1, x0), n(a1)]]) out.push(...pt, ...nn);
  }
}

export function createRenderer(initialCanvas, overlay) {
  let canvas = initialCanvas;
  const parse = createColorParser();
  const camera = { yaw: -0.5, pitch: 0.95, distance: 260, target: [0, 0, 0], fov: (38 * Math.PI) / 180 };
  let viewProj = new Float32Array(16), inverse = new Float32Array(16), eye = [0, 0, 0];
  let palette = readThemePalette(canvas, parse);
  let width = 1, height = 1, dpr = 1;
  let mesh = null;
  let shadow = { box: [0, 0, 0, 0], soft: [2, 0.25] };
  let fallbackImage = null;
  let lost = false;
  let indexCount = 0;
  let propCount = 0;
  let texSize = [0, 0];
  let target = null;
  let lastProps = null;
  let lastTextures = null;

  let gl = openWebGL2(canvas);
  let res = gl && buildResources();
  if (gl && !res) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
    gl = null;
  }
  const fallback = gl ? null : canvas.getContext("2d");
  if (gl) watchContext();

  const api = {
    mode: gl ? "webgl" : fallback ? "canvas" : "none",
    canvas,
    camera,
    get palette() { return palette; },
    get table() { return tableRgb(palette); },
    resize,
    updateCamera,
    setMesh,
    updatePose,
    uploadTextures,
    setProps,
    render,
    pick,
    projectSurface,
    refreshTheme,
    fit,
    dispose,
  };
  resize();
  return api;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    for (const c of [canvas, overlay]) {
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
    }
    updateCamera();
  }

  function updateCamera() {
    const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    eye = [
      camera.target[0] + camera.distance * cp * Math.sin(camera.yaw),
      camera.target[1] - camera.distance * cp * Math.cos(camera.yaw),
      camera.target[2] + camera.distance * sp,
    ];
    const up = camera.pitch > 1.5 ? [Math.sin(camera.yaw), -Math.cos(camera.yaw) * -1, 0] : [0, 0, 1];
    const view = lookAt(eye, camera.target, camera.pitch > 1.5 ? [-Math.sin(camera.yaw), Math.cos(camera.yaw), 0] : up);
    viewProj = multiply(perspective(camera.fov, width / height, Math.max(0.5, camera.distance * 0.05), 4000), view);
    inverse = invert(viewProj);
  }

  function compile(vs, fs) {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let k = 0; k < count; k++) {
      const info = gl.getActiveUniform(program, k);
      uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
    return { program, uniforms, attrib: (name) => gl.getAttribLocation(program, name) };
  }

  function buildResources() {
    const programs = [compile(CLOTH_VS, CLOTH_FS), compile(TABLE_VS, TABLE_FS), compile(PROP_VS, PROP_FS)];
    if (programs.some((p) => !p)) {
      for (const p of programs) if (p) gl.deleteProgram(p.program);
      return null;
    }
    const [cloth, table, prop] = programs;
    const built = {
      cloth, table, prop,
      clothVao: gl.createVertexArray(),
      tableVao: gl.createVertexArray(),
      propVao: gl.createVertexArray(),
      buffers: { pos: gl.createBuffer(), normal: gl.createBuffer(), uv: gl.createBuffer(), index: gl.createBuffer() },
      tableBuffer: gl.createBuffer(),
      propBuffer: gl.createBuffer(),
      textures: { front: gl.createTexture(), back: gl.createTexture(), wet: gl.createTexture() },
    };
    gl.bindVertexArray(built.tableVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, built.tableBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-600, -600, 0, 600, -600, 0, 600, 600, 0, -600, -600, 0, 600, 600, 0, -600, 600, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(table.attrib("aPos"));
    gl.vertexAttribPointer(table.attrib("aPos"), 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(built.propVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, built.propBuffer);
    gl.enableVertexAttribArray(prop.attrib("aPos"));
    gl.vertexAttribPointer(prop.attrib("aPos"), 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(prop.attrib("aNormal"));
    gl.vertexAttribPointer(prop.attrib("aNormal"), 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
    return built;
  }

  function watchContext() {
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      lost = true;
      res = null;
      target = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      res = buildResources();
      if (!res) return;
      lost = false;
      texSize = [0, 0];
      indexCount = 0;
      propCount = 0;
      if (mesh) setMesh(mesh);
      if (lastProps) setProps(...lastProps);
      if (lastTextures) uploadTextures(...lastTextures);
    });
  }

  function refreshTheme() {
    palette = readThemePalette(canvas, parse);
  }

  function setMesh(next) {
    mesh = next;
    if (!res) return;
    const { cloth, clothVao, buffers } = res;
    gl.bindVertexArray(clothVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(cloth.attrib("aPos"));
    gl.vertexAttribPointer(cloth.attrib("aPos"), 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.normal);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.normals.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(cloth.attrib("aNormal"));
    gl.vertexAttribPointer(cloth.attrib("aNormal"), 3, gl.FLOAT, false, 0, 0);
    const uv = new Float32Array(mesh.count * 2);
    const w = mesh.uv[(mesh.mx - 1) * 2], h = mesh.uv[(mesh.count - 1) * 2 + 1];
    for (let k = 0; k < mesh.count; k++) {
      uv[k * 2] = mesh.uv[k * 2] / w;
      uv[k * 2 + 1] = mesh.uv[k * 2 + 1] / h;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(cloth.attrib("aUv"));
    gl.vertexAttribPointer(cloth.attrib("aUv"), 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    indexCount = mesh.indices.length;
    gl.bindVertexArray(null);
    updatePose();
  }

  function updatePose() {
    if (!mesh) return;
    const { min, max } = mesh.bounds;
    const lift = Math.max(0, min[2]);
    const pad = 0.6 + lift * 0.25;
    shadow = { box: [min[0] - pad * 0.2, min[1] - pad * 0.2, max[0] + pad * 0.2, max[1] + pad * 0.2], soft: [1.2 + lift * 0.9, lift > 20 ? 0.12 : 0.28] };
    if (!res) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buffers.pos);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buffers.normal);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.normals);
  }

  function uploadTextures(front, back, wet, nx, ny) {
    lastTextures = [front, back, wet, nx, ny];
    if (!gl) {
      fallback && drawFallbackTexture(front, back, nx, ny);
      return;
    }
    if (!res) return;
    const sizeChanged = texSize[0] !== nx || texSize[1] !== ny;
    for (const [tex, data, srgb] of [[res.textures.front, front, true], [res.textures.back, back, true], [res.textures.wet, wet, false]]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (sizeChanged) {
        gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, nx, ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nx, ny, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    texSize = [nx, ny];
  }

  function drawFallbackTexture(front, back, nx, ny) {
    if (!fallbackImage || fallbackImage.width !== nx || fallbackImage.height !== ny) {
      fallbackImage = { width: nx, height: ny, canvas: document.createElement("canvas"), front: null, back: null };
      fallbackImage.canvas.width = nx;
      fallbackImage.canvas.height = ny;
    }
    fallbackImage.front = front;
    fallbackImage.back = back;
  }

  function setProps(mount, clothModel) {
    lastProps = [mount, clothModel];
    if (!res) return;
    const data = [];
    const w = clothModel.widthCm, h = clothModel.heightCm;
    if (mount === "frame") {
      const t = 3, z = 4;
      box(data, [-w / 2 - t, -h / 2 - t, 0], [w / 2 + t, -h / 2, z]);
      box(data, [-w / 2 - t, h / 2, 0], [w / 2 + t, h / 2 + t, z]);
      box(data, [-w / 2 - t, -h / 2, 0], [-w / 2, h / 2, z]);
      box(data, [w / 2, -h / 2, 0], [w / 2 + t, h / 2, z]);
    } else if (mount === "hang") {
      const z = rodHeight(clothModel);
      cylinderX(data, -w / 2 - 14, w / 2 + 14, 0, z, 1.5);
      for (const x of [-w / 2 - 12, w / 2 + 12]) box(data, [x - 1.2, -1.2, 0], [x + 1.2, 1.2, z]);
    }
    propCount = data.length / 6;
    gl.bindBuffer(gl.ARRAY_BUFFER, res.propBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  }

  function fit(bounds, preset = "angle") {
    const { min, max } = bounds;
    const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 8);
    camera.target = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const views = { top: [0, 1.5707], angle: [-0.5, 0.92], side: [-1.25, 0.2] };
    const [yaw, pitch] = views[preset] ?? [camera.yaw, camera.pitch];
    camera.yaw = yaw;
    camera.pitch = pitch;
    const aspect = width / height;
    camera.distance = (size * 0.62) / Math.tan(camera.fov / 2) / Math.min(1, aspect * 0.9) + 10;
    updateCamera();
  }

  function depthTarget() {
    if (target && target.width === canvas.width && target.height === canvas.height) return target;
    if (target) deleteTarget();
    const framebuffer = gl.createFramebuffer();
    const color = gl.createRenderbuffer();
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, canvas.width, canvas.height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, canvas.width, canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    target = { framebuffer, color, depth, width: canvas.width, height: canvas.height };
    return target;
  }

  function deleteTarget() {
    gl.deleteFramebuffer(target.framebuffer);
    gl.deleteRenderbuffer(target.color);
    gl.deleteRenderbuffer(target.depth);
    target = null;
  }

  function render({ heat = false, translucency = 0.5, luster = 0.5, sizeCm = [1, 1], flipped = false }) {
    if (!gl) {
      if (fallback) renderFallback(flipped);
      return;
    }
    if (!res) return;
    const { cloth, table, prop, tableVao, propVao, clothVao, textures } = res;
    const p = palette;
    const tableColor = tableRgb(p);
    const lineRgb = p.isLight ? p.fgMuted : p.fgSubtle;
    const frame = depthTarget();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame.framebuffer);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const bg = linear(p.isLight ? p.tone1 : p.tone0).map((c) => Math.pow(c, 1 / 2.2));
    gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const light = [0.35, -0.55, 0.9];
    const ambient = p.isLight ? [0.34, 0.34, 0.35] : [0.26, 0.26, 0.28];

    gl.useProgram(table.program);
    gl.uniformMatrix4fv(table.uniforms.uViewProj, false, viewProj);
    gl.uniform3fv(table.uniforms.uTable, linear(tableColor));
    gl.uniform3fv(table.uniforms.uLine, linear(lineRgb));
    gl.uniform4fv(table.uniforms.uShadowBox, shadow.box);
    gl.uniform2fv(table.uniforms.uShadowSoft, shadow.soft);
    gl.bindVertexArray(tableVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (propCount) {
      gl.useProgram(prop.program);
      gl.uniformMatrix4fv(prop.uniforms.uViewProj, false, viewProj);
      gl.uniform3fv(prop.uniforms.uColor, linear(p.isLight ? p.fgSubtle : mixRgbArr(p.tone3, p.fgSubtle, 0.5)));
      gl.uniform3fv(prop.uniforms.uLight, light);
      gl.uniform3fv(prop.uniforms.uAmbient, ambient);
      gl.bindVertexArray(propVao);
      gl.drawArrays(gl.TRIANGLES, 0, propCount);
    }

    if (mesh && indexCount && texSize[0]) {
      gl.useProgram(cloth.program);
      const u = cloth.uniforms;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniform3fv(u.uLight, light);
      gl.uniform3fv(u.uEye, eye);
      gl.uniform3fv(u.uAmbient, ambient);
      gl.uniform3fv(u.uGround, linear(tableColor));
      gl.uniform3fv(u.uAccent, linear(p.accent));
      gl.uniform3fv(u.uPending, linear(p.pending));
      gl.uniform2fv(u.uSizeCm, sizeCm);
      gl.uniform1f(u.uTranslucency, translucency);
      gl.uniform1f(u.uLuster, luster);
      gl.uniform1f(u.uHeat, heat ? 1 : 0);
      [textures.front, textures.back, textures.wet].forEach((tex, k) => {
        gl.activeTexture(gl.TEXTURE0 + k);
        gl.bindTexture(gl.TEXTURE_2D, tex);
      });
      gl.uniform1i(u.uFront, 0);
      gl.uniform1i(u.uBack, 1);
      gl.uniform1i(u.uWet, 2);
      gl.bindVertexArray(clothVao);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, frame.width, frame.height, 0, 0, frame.width, frame.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function fallbackLayout() {
    if (!mesh) return null;
    const w = mesh.uv[(mesh.mx - 1) * 2], h = mesh.uv[(mesh.count - 1) * 2 + 1];
    const scale = Math.min((width - 32) / w, (height - 32) / h);
    return { scale, ox: (width - w * scale) / 2, oy: (height - h * scale) / 2, w, h };
  }

  function renderFallback(flipped) {
    const ctx = fallback;
    const p = palette;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = `rgb(${tableRgb(p).join(",")})`;
    ctx.fillRect(0, 0, width, height);
    const layout = fallbackLayout();
    if (!layout || !fallbackImage?.front) return;
    const { scale, ox, oy, w, h } = layout;
    ctx.strokeStyle = `rgba(${p.fgSubtle.join(",")},0.18)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 10) { ctx.moveTo(ox + x * scale, oy - 8); ctx.lineTo(ox + x * scale, oy + h * scale + 8); }
    for (let y = 0; y <= h; y += 10) { ctx.moveTo(ox - 8, oy + y * scale); ctx.lineTo(ox + w * scale + 8, oy + y * scale); }
    ctx.stroke();
    const img = fallbackImage;
    const pixels = new ImageData(new Uint8ClampedArray(flipped ? img.back : img.front), img.width, img.height);
    img.canvas.getContext("2d").putImageData(pixels, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    if (flipped) {
      ctx.translate(ox * 2 + w * scale, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img.canvas, ox, oy, w * scale, h * scale);
    ctx.restore();
  }

  function pick(clientX, clientY, { flipped = false, solid = null } = {}) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left, sy = clientY - rect.top;
    if (!gl) {
      const layout = fallbackLayout();
      if (!layout) return { hit: false };
      let u = (sx - layout.ox) / layout.scale;
      const v = (sy - layout.oy) / layout.scale;
      if (flipped) u = layout.w - u;
      if (u < 0 || v < 0 || u > layout.w || v > layout.h || (solid && !solid(u, v))) return { hit: false };
      return { hit: true, u, v, frontFace: !flipped };
    }
    if (lost || !mesh) return { hit: false };
    const nx = (sx / width) * 2 - 1, ny = 1 - (sy / height) * 2;
    const near = transform(inverse, [nx, ny, -1]), far = transform(inverse, [nx, ny, 1]);
    const dir = [far[0] - near[0], far[1] - near[1], far[2] - near[2]];
    const len = Math.hypot(...dir);
    return raycastCloth(mesh, near, dir.map((d) => d / len), solid);
  }

  function projectSurface(u, v, flipped = false) {
    if (!gl) {
      const layout = fallbackLayout();
      return layout && [layout.ox + (flipped ? layout.w - u : u) * layout.scale, layout.oy + v * layout.scale];
    }
    if (!mesh) return null;
    const q = transform(viewProj, surfacePoint(mesh, u, v));
    if (q[3] <= 0) return null;
    return [((q[0] + 1) / 2) * width, ((1 - q[1]) / 2) * height];
  }

  function dispose() {
    if (!res) return;
    for (const b of Object.values(res.buffers)) gl.deleteBuffer(b);
    for (const t of Object.values(res.textures)) gl.deleteTexture(t);
    for (const vao of [res.clothVao, res.tableVao, res.propVao]) gl.deleteVertexArray(vao);
    gl.deleteBuffer(res.tableBuffer);
    gl.deleteBuffer(res.propBuffer);
    if (target) deleteTarget();
    for (const pr of [res.cloth, res.table, res.prop]) gl.deleteProgram(pr.program);
    res = null;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
