import { mountBar, savedScrollbars } from "./viewport.js";
import { init, toast } from "../src/js/index.js";
import {
  AIRFLOW, APPLICATORS, CHEMISTRY, DEPTH, DYE_BRANDS, FABRICS, FOLD_PRESETS, MOUNTS, PRETREATMENTS, SIZE_LIMITS, SIZE_PRESETS, SPEEDS,
  addBrand, addColor, applicatorOf, brandOf, computeFabricPhysics, dyeLabel, fabricOf, pretreatmentOf,
} from "./silk-dye/catalog.js";
import { BASELINE_CALIBRATION, createSimulation, dropImpact, evaporationRate, makeInk, penResponse } from "./silk-dye/physics.js";
import {
  appendFold, computeContacts, createCloth, createMesh, creaseLines, customCrease, cutPath, gravityField, mountExposure, popFold, poseMesh,
  prepareStages, presetStages, restoreMask, stackLandingPoints, syncVertexMask, topLayerAt, trimBias, trimCorners,
} from "./silk-dye/cloth.js";
import { createRenderer } from "./silk-dye/renderer.js";
import { RING_SHARPNESS, dropOnSwatch, loadProfiles, saveProfile, solveCalibration, spotDiameterMm } from "./silk-dye/calibration.js";
import { coalesced, createSkyBridge, penFromPointer, penOrbits, penReading } from "./silk-dye/pen.js";
import { createGpuAccelerator } from "./silk-dye/physics-gpu.js";

mountBar();
init({ scrollbars: savedScrollbars() });

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const UNDO_DEPTH = 8;

const state = {
  pointer: "paint",
  tool: null,
  weave: "habotai",
  momme: 6,
  size: "scarf",
  widthCm: 35,
  heightCm: 180,
  pretreat: "dry",
  damp: 40,
  brand: "dharma-acid",
  color: 3,
  applicator: "dropper",
  params: Object.fromEntries(APPLICATORS.map((a) => [a.id, Object.fromEntries(a.params.map((p) => [p.id, p.value]))])),
  depth: DEPTH.value,
  speed: "1",
  lastSpeed: "1",
  tempC: 22,
  humidityPct: 50,
  air: "still",
  heat: false,
  preview: false,
  previewSide: "front",
  previewCreases: true,
  ring: "medium",
  calibration: { ...BASELINE_CALIBRATION },
  cursor: null,
};

const fabric = computeFabricPhysics(state.weave, state.momme);
let sim, model, mesh;
const anim = { progress: 0, target: 0, flip: 0, mountFrom: "flat", mountTo: "flat", mountT: 1, active: false };
const undoStack = [];
let textures = null;
let shownVersion = -1;
let poseDirty = true;
let overlayDirty = true;
let virtualDrop = null;
let realRate = 0;
let creases = [];
let dryTextures = null;
let previewVersion = -1;
let previewAt = 0;
let framedFolds = 0;
const dryCanvas = document.createElement("canvas");

const overlay = $("overlay");
const overlayCtx = overlay.getContext("2d");
const renderer = createRenderer($("stage"), overlay);
const stage = renderer.canvas;

function element(tag, props = {}, text) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "style") el.setAttribute("style", v);
    else if (k in el && typeof el[k] !== "function") el[k] = v;
    else el.setAttribute(k, v);
  }
  if (text != null) el.textContent = text;
  return el;
}

function fillSelect(select, items, value) {
  select.replaceChildren(...items.map((item) => element("option", { value: item.id }, item.name)));
  select.value = value;
}

const wiredSegs = new WeakSet();

function renderSeg(group, items, value, onPick) {
  if (!wiredSegs.has(group)) {
    wiredSegs.add(group);
    if (!group.childElementCount) group.append(...items.map((item) => element("button", { type: "button", value: item.id }, item.name)));
    group.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (button && group.contains(button)) onPick(button.value);
    });
  }
  for (const button of group.children) button.setAttribute("aria-pressed", String(button.value === value));
}

const write = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

function formatTime(seconds) {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

const activeBrand = () => brandOf(state.brand);
const activeColor = () => activeBrand().colors[Math.min(state.color, activeBrand().colors.length - 1)];
const activeApplicator = () => applicatorOf(state.applicator);
const conditions = () => ({ tempC: state.tempC, humidityPct: state.humidityPct, airflow: AIRFLOW.find((a) => a.id === state.air).speed });

function buildSilk() {
  sim = createSimulation({ widthCm: state.widthCm, heightCm: state.heightCm, fabric });
  sim.conditions = conditions();
  sim.calibration = { ...state.calibration };
  model = createCloth({ widthCm: state.widthCm, heightCm: state.heightCm });
  mesh = createMesh(model);
  restage();
  textures = { front: new Uint8Array(sim.n * 4), back: new Uint8Array(sim.n * 4), wet: new Uint8Array(sim.n * 4) };
  dryTextures = { front: new Uint8ClampedArray(sim.n * 4), back: new Uint8ClampedArray(sim.n * 4) };
  dryCanvas.width = sim.nx;
  dryCanvas.height = sim.ny;
  previewVersion = -1;
  Object.assign(anim, { progress: 0, target: 0, flip: 0, mountFrom: "flat", mountTo: "flat", mountT: 1, active: false });
  state.cursor = { u: state.widthCm / 2, v: state.heightCm / 2 };
  poseMesh(mesh, model, anim);
  renderer.setMesh(mesh);
  renderer.setProps("flat", model);
  renderer.fit(mesh.bounds, "angle");
  framedFolds = 0;
  shownVersion = -1;
  settle();
}

const silkIsBlank = () => sim.isBlank() && !model.stages.length && !model.flipped && model.mount === "flat";

function replaceSilk(widthCm, heightCm, size) {
  state.size = size;
  if (widthCm === model.widthCm && heightCm === model.heightCm) {
    syncControls();
    return;
  }
  const keep = undoStack.length > 0 || !silkIsBlank();
  if (keep) pushUndo({ silk: { sim, model, mesh, textures, dryTextures, cursor: state.cursor } });
  state.widthCm = widthCm;
  state.heightCm = heightCm;
  buildSilk();
  wake();
  toast(`New silk, ${widthCm} × ${heightCm} cm.${keep ? " Undo brings the previous one back." : ""}`);
}

const sizeOf = ({ widthCm, heightCm }) => SIZE_PRESETS.find((p) => p.widthCm === widthCm && p.heightCm === heightCm)?.id ?? "custom";

function restoreSilk(saved) {
  ({ sim, model, mesh, textures, dryTextures } = saved);
  Object.assign(state, { widthCm: model.widthCm, heightCm: model.heightCm, size: sizeOf(model), cursor: saved.cursor });
  sim.conditions = conditions();
  sim.calibration = { ...state.calibration };
  sim.maskChanged();
  dryCanvas.width = sim.nx;
  dryCanvas.height = sim.ny;
  previewVersion = -1;
  renderer.setMesh(mesh);
  showModel();
  frameFolds("keep");
}

function showModel() {
  restage();
  syncVertexMask(mesh, sim);
  Object.assign(anim, { progress: model.stages.length, target: model.stages.length, flip: model.flipped ? 1 : 0, mountFrom: model.mount, mountTo: model.mount, mountT: 1, active: false });
  renderer.setProps(model.mount, model);
  shownVersion = -1;
  settle();
}

function updateFabric() {
  stopVirtualDrop();
  Object.assign(fabric, computeFabricPhysics(state.weave, state.momme));
  if (!sim) return;
  restage();
  sim.maskChanged();
  poseDirty = true;
  shownVersion = -1;
  syncControls();
  wake();
}

function restage() {
  prepareStages(mesh, model, fabric);
  creases = creaseLines(model);
}

const foldCount = () => Math.min(anim.target, model.stages.length);
const layerCount = () => mesh.stageData[foldCount()].layers;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function stackText() {
  const folds = foldCount();
  return folds ? `${plural(folds, "fold")} · ${layerCount()} layers` : "Flat (1 layer)";
}

function settle() {
  poseMesh(mesh, model, anim);
  renderer.updatePose();
  poseDirty = false;
  const folded = model.mount === "flat" && model.stages.length > 0 && anim.progress >= model.stages.length;
  if (model.mount === "flat") computeContacts(model, sim);
  else mountExposure(model, sim);
  sim.contactsActive = folded;
  gravityField(mesh, model, sim);
  sim.hang = model.mount === "hang";
  sim.wake();
  syncControls();
}

function pushUndo(entry) {
  undoStack.push(entry);
  if (undoStack.length > UNDO_DEPTH) undoStack.shift();
  $("undo").disabled = false;
}

function checkpoint(fold = { stages: model.stages, preset: model.preset }) {
  sim.snapshot();
  pushUndo({ stages: structuredClone(fold.stages), preset: fold.preset, mount: model.mount, flipped: model.flipped });
}

function undo() {
  const shot = undoStack.pop();
  if (shot?.silk) {
    restoreSilk(shot.silk);
    announce(`Undone. Back to ${model.widthCm} × ${model.heightCm} cm silk.`);
  } else {
    if (!shot || !sim.restore()) return;
    Object.assign(model, { stages: shot.stages, preset: shot.preset, mount: shot.mount, flipped: shot.flipped });
    showModel();
    if (model.stages.length !== framedFolds) frameFolds("keep");
    announce("Undone");
  }
  $("undo").disabled = !undoStack.length;
  wake();
}

function announce(text) {
  write($("stage-live"), text);
}

function setFold(id) {
  checkpoint();
  model.preset = id;
  model.stages = presetStages(id, model.widthCm, model.heightCm);
  restage();
  anim.progress = 0;
  anim.target = model.stages.length;
  if (model.mount !== "flat") setMount("flat");
  startAnimation();
}

function commitUnfold() {
  if (model.stages.length <= anim.target) return;
  while (model.stages.length > anim.target) popFold(model);
  restage();
  anim.progress = Math.min(anim.progress, anim.target);
}

function stackFold(fold) {
  commitUnfold();
  const before = { stages: model.stages.slice(), preset: model.preset };
  const from = model.stages.length;
  if (!fold()) return false;
  checkpoint(before);
  restage();
  anim.progress = Math.min(anim.progress, from);
  anim.target = model.stages.length;
  if (model.mount !== "flat") setMount("flat");
  startAnimation();
  announce(stackText());
  return true;
}

function addFold(kind) {
  if (!stackFold(() => appendFold(model, mesh, kind))) toast("The folded silk is too small to fold that way again", { tone: "warning" });
}

function unfoldTo(count) {
  const from = foldCount();
  if (count >= from) {
    announce(from ? stackText() : "Already unfolded");
    return;
  }
  checkpoint({ stages: model.stages.slice(0, from), preset: model.preset });
  anim.target = count;
  startAnimation();
  announce(count ? `Unfolding to ${plural(count, "fold")}` : "Unfolding all folds");
}

function setMount(id) {
  if (id === model.mount && anim.mountT >= 1) return;
  anim.mountFrom = anim.mountT >= 1 ? model.mount : anim.mountTo;
  anim.mountTo = id;
  anim.mountT = 0;
  model.mount = id;
  renderer.setProps(id, model);
  startAnimation();
}

function flip() {
  checkpoint();
  model.flipped = !model.flipped;
  startAnimation();
}

function startAnimation() {
  sim.contactsActive = false;
  anim.active = true;
  if (reduced.matches) {
    anim.progress = anim.target;
    anim.flip = model.flipped ? 1 : 0;
    anim.mountT = 1;
  }
  poseDirty = true;
  syncControls();
  wake();
}

function stepAnimation(dt) {
  if (!anim.active) return false;
  const towards = (value, target, rate) => (value < target ? Math.min(target, value + rate * dt) : Math.max(target, value - rate * dt));
  const foldRate = Math.max(1 / 0.7, model.stages.length / 2.4);
  anim.progress = towards(anim.progress, anim.target, foldRate);
  anim.flip = towards(anim.flip, model.flipped ? 1 : 0, 1 / 0.9);
  anim.mountT = towards(anim.mountT, 1, 1 / 0.9);
  poseDirty = true;
  const done = anim.progress === anim.target && anim.flip === (model.flipped ? 1 : 0) && anim.mountT >= 1;
  if (done) {
    anim.active = false;
    anim.mountFrom = model.mount;
    commitUnfold();
    settle();
    if (model.stages.length !== framedFolds) frameFolds("keep");
    else if (anim.target === 0) frameFolds("angle");
  }
  return true;
}

function frameFolds(preset) {
  renderer.fit(meshBoundsAfterPose(), preset);
  framedFolds = model.stages.length;
}

function meshBoundsAfterPose() {
  poseMesh(mesh, model, anim);
  renderer.updatePose();
  return mesh.bounds;
}

function inkNow() {
  return makeInk(activeBrand(), activeColor(), state.depth, fabric, pretreatmentOf(state.pretreat));
}

function reticleRadius() {
  const p = state.params[state.applicator];
  switch (state.applicator) {
    case "dropper": return dropImpact(p.volumeMl, p.heightCm).radiusCm;
    case "bottle": return (p.tipMm / 10) * 1.25;
    case "brush": return p.widthMm / 20;
    case "mist": return p.coneCm / 2;
    case "salt": return p.spreadCm / 2;
    case "resist": return Math.max(0.3, p.lineMm / 20);
    case "solvent": return dropImpact(p.volumeMl, 3).radiusCm;
    default: return 1;
  }
}

let stroke = null;

function silkPen(pen, at) {
  if (!pen || (!pen.tiltX && !pen.tiltY)) return pen;
  const su = at.u < model.widthCm - 1 ? 1 : -1, sv = at.v < model.heightCm - 1 ? 1 : -1;
  const o = renderer.projectSurface(at.u, at.v, model.flipped);
  const pu = renderer.projectSurface(at.u + su, at.v, model.flipped);
  const pv = renderer.projectSurface(at.u, at.v + sv, model.flipped);
  const upright = { pressure: pen.pressure, tiltX: 0, tiltY: 0 };
  if (!o || !pu || !pv) return upright;
  const a = (pu[0] - o[0]) * su, b = (pv[0] - o[0]) * sv, c = (pu[1] - o[1]) * su, d = (pv[1] - o[1]) * sv;
  const det = a * d - b * c;
  if (!det) return upright;
  const sx = Math.tan((pen.tiltX * Math.PI) / 180), sy = Math.tan((pen.tiltY * Math.PI) / 180);
  const du = (d * sx - b * sy) / det, dv = (a * sy - c * sx) / det;
  const scale = Math.hypot(sx, sy) / (Math.hypot(du, dv) || 1);
  const deg = (t) => (Math.atan(t * scale) * 180) / Math.PI;
  return { pressure: pen.pressure, tiltX: deg(du), tiltY: deg(dv) };
}

function applyAt(hit, time, pen = null) {
  const p = state.params[state.applicator];
  const back = !hit.frontFace;
  const ink = activeApplicator().dyed ? inkNow() : null;
  const at = { u: hit.u, v: hit.v };
  const { amount, width, lean } = penResponse(state.applicator, silkPen(pen, at));
  switch (state.applicator) {
    case "dropper": {
      const impact = sim.applyDrop({ ...at, volumeMl: p.volumeMl * amount, heightCm: p.heightCm, ink, back, lean });
      announce(`Drop landed at ${impact.velocity.toFixed(1)} m/s, Weber number ${impact.weber.toFixed(0)}${impact.satellites ? `, ${impact.satellites} satellite drops` : ""}`);
      break;
    }
    case "mist": sim.applyMist({ ...at, volumeMl: p.volumeMl * amount, coneCm: p.coneCm, ink, back, lean }); break;
    case "salt": sim.applySalt({ ...at, grainMm: p.grainMm, grains: Math.max(1, Math.round(p.grains * amount)), spreadCm: p.spreadCm, lean }); break;
    case "solvent": sim.applySolvent({ ...at, volumeMl: p.volumeMl * amount, alcohol: p.alcohol, back, lean }); break;
    case "bottle":
      sim.applySegment({ a: at, b: at, ml: p.flowMlS * 0.08 * amount, widthCm: (p.tipMm / 10) * 2.5, ink, back, lean });
      stroke = { kind: "bottle", last: at, time, ink, back };
      break;
    case "brush":
      stroke = { kind: "brush", last: at, time, ink, back, load: p.loadMl };
      break;
    case "resist":
      sim.applyResist({ a: at, b: at, lineMm: p.lineMm * width });
      stroke = { kind: "resist", last: at };
      break;
  }
}

function continueStroke(hit, time, pen = null) {
  if (!stroke || !hit.hit) return;
  const at = { u: hit.u, v: hit.v };
  const p = state.params[state.applicator];
  const len = Math.hypot(at.u - stroke.last.u, at.v - stroke.last.v);
  if (stroke.kind === "crease" || stroke.kind === "scissors") {
    if (len > 0.4) {
      stroke.points.push(at);
      stroke.last = at;
    }
    overlayDirty = true;
    return;
  }
  if (len < Math.min(sim.dx, sim.dy) * 0.5) return;
  const { amount, width, lean } = penResponse(stroke.kind, silkPen(pen, at));
  if (stroke.kind === "bottle") {
    const seconds = Math.min(0.25, (time - stroke.time) / 1000);
    sim.applySegment({ a: stroke.last, b: at, ml: p.flowMlS * seconds * amount, widthCm: (p.tipMm / 10) * 2.5, ink: stroke.ink, back: stroke.back, lean });
  } else if (stroke.kind === "brush") {
    const ml = Math.min(stroke.load, stroke.load * (1 - Math.exp(-len / 15)) * amount);
    stroke.load -= ml;
    sim.applySegment({ a: stroke.last, b: at, ml, widthCm: (p.widthMm / 10) * width, ink: stroke.ink, back: stroke.back, direct: true, lean });
  } else if (stroke.kind === "resist") {
    sim.applyResist({ a: stroke.last, b: at, lineMm: p.lineMm * width });
  }
  stroke.last = at;
  stroke.time = time;
}

function cancelStroke() {
  if (!stroke) return;
  stroke = null;
  overlayDirty = true;
  shownVersion = -1;
  wake();
}

function endStroke() {
  if (!stroke) return;
  if (stroke.kind === "crease") {
    const points = stroke.points;
    if (points.length > 1 && !stackFold(() => customCrease(model, mesh, points[0], points.at(-1)))) {
      toast("Draw the crease across the silk so it has two sides", { tone: "warning" });
    }
  } else if (stroke.kind === "scissors") {
    if (stroke.points.length > 1) {
      checkpoint();
      cutPath(sim, stroke.points);
      syncVertexMask(mesh, sim);
      settle();
      announce("Cut");
    }
  }
  stroke = null;
  overlayDirty = true;
  shownVersion = -1;
  wake();
}

const pointers = new Map();
let drag = null;
let hover = null;

function pinchDistance() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}

stage.addEventListener("contextmenu", (event) => event.preventDefault());
const solidAt = (u, v) => sim.mask[sim.cellOf(u, v).i] >= 0.5;

function pickSilk(clientX, clientY) {
  const hit = renderer.pick(clientX, clientY, { flipped: model.flipped, solid: solidAt });
  return hit.hit ? { ...hit, ...receivingLayer(hit.u, hit.v) } : hit;
}

function receivingLayer(u, v) {
  return anim.active ? { u, v, frontFace: !model.flipped } : topLayerAt(model, sim, u, v);
}

function beginCamera(mode, x, y) {
  cancelStroke();
  drag = { mode, x, y };
}

function moveCamera(x, y) {
  const cam = renderer.camera;
  const dx = x - drag.x, dy = y - drag.y;
  if (drag.mode === "orbit") {
    cam.yaw -= dx * 0.008;
    cam.pitch = Math.min(1.55, Math.max(0.06, cam.pitch + dy * 0.006));
  } else {
    const k = cam.distance * 0.0016;
    cam.target[0] += (-Math.cos(cam.yaw) * dx - Math.sin(cam.yaw) * dy) * k;
    cam.target[1] += (-Math.sin(cam.yaw) * dx + Math.cos(cam.yaw) * dy) * k;
  }
  drag.x = x;
  drag.y = y;
  renderer.updateCamera();
}

function beginPaint(x, y, time, pen, id) {
  const hit = pickSilk(x, y);
  if (!hit.hit) return;
  state.cursor = { u: hit.u, v: hit.v };
  if (state.tool) {
    stroke = { kind: state.tool, points: [{ u: hit.u, v: hit.v }], last: { u: hit.u, v: hit.v } };
  } else {
    checkpoint();
    applyAt(hit, time, pen);
  }
  if (stroke) stroke.pointerId = id;
  wake();
}

let penShown = null;
let penDirty = false;
let skyDevice = null;

function showPen(pen) {
  if (pen === penShown) return;
  penShown = pen;
  penDirty = true;
}

stage.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "pen" && sky.ownsPen()) return;
  stage.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 2) {
    cancelStroke();
    drag = { mode: "pinch", distance: pinchDistance() };
    return;
  }
  const pan = event.button === 1 || event.shiftKey;
  const orbit = event.button === 2 || event.altKey || penOrbits(event) || (state.pointer === "orbit" && event.button === 0);
  if (pan || orbit) {
    beginCamera(pan ? "pan" : "orbit", event.clientX, event.clientY);
    return;
  }
  if (event.button !== 0) return;
  beginPaint(event.clientX, event.clientY, event.timeStamp, penFromPointer(event), event.pointerId);
});

stage.addEventListener("pointermove", (event) => {
  if (event.pointerType === "pen" && sky.ownsPen()) return;
  const tracked = pointers.get(event.pointerId);
  if (tracked) {
    tracked.x = event.clientX;
    tracked.y = event.clientY;
  }
  hover = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  showPen(penFromPointer(event));
  if (stroke && !drag && stroke.pointerId === event.pointerId) {
    for (const point of coalesced(event)) continueStroke(pickSilk(point.clientX, point.clientY), point.timeStamp, penFromPointer(point));
  } else if (drag?.mode === "pinch" && pointers.size === 2) {
    const distance = pinchDistance();
    renderer.camera.distance = Math.min(1200, Math.max(25, renderer.camera.distance * (drag.distance / distance)));
    drag.distance = distance;
    renderer.updateCamera();
  } else if (drag) moveCamera(event.clientX, event.clientY);
  overlayDirty = true;
  wake();
});

const skyPen = {
  down(x, y, pen, time) {
    if (!drag && !stroke) beginPaint(x, y, time, pen, "sky");
  },
  move(x, y, pen, time) {
    if (stroke?.pointerId === "sky" && !drag) continueStroke(pickSilk(x, y), time, pen);
  },
  up() {
    if (stroke?.pointerId === "sky") endStroke();
  },
  orbitStart(x, y) {
    if (!pointers.size) beginCamera("orbit", x, y);
  },
  orbitMove(x, y) {
    if (drag?.mode === "orbit" && !pointers.size) moveCamera(x, y);
  },
  orbitEnd() {
    if (drag?.mode === "orbit" && !pointers.size) drag = null;
  },
  hover(x, y, pen) {
    hover = { x, y, time: performance.now() };
    showPen(pen);
    overlayDirty = true;
    wake();
  },
  leave() {
    hover = null;
    showPen(null);
    overlayDirty = true;
    wake();
  },
};

const SKY_NOTICES = {
  unreachable: "Open Sky and turn on Web canvas bridge.",
  lost: "Sky stopped streaming the pen. Attach Sky again when it is back.",
  remote: "Sky streams the pen only to pages opened from localhost.",
};

const sky = createSkyBridge({
  surface: stage,
  pen: skyPen,
  onPhase(phase, detail) {
    const button = $("sky-attach");
    button.setAttribute("aria-pressed", String(phase !== "off"));
    if (phase === "probing") button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
    if (SKY_NOTICES[detail]) toast(SKY_NOTICES[detail], { tone: "warning" });
    if (phase === "paused") announce("Sky paused while this tab is in the background");
    if (phase === "off") skyDevice = null;
    penDirty = true;
    wake();
  },
  onReady(device) {
    const name = device.model || "pen tablet";
    if (skyDevice !== name) announce(`Sky attached: ${name}`);
    skyDevice = name;
    penDirty = true;
    wake();
  },
  onAction(source, delta) {
    endStroke();
    SKY_ACTIONS[source]?.(delta);
  },
});

const PRIMARY_PARAM = { dropper: "volumeMl", bottle: "flowMlS", brush: "widthMm", mist: "coneCm", salt: "spreadCm", resist: "lineMm", solvent: "volumeMl" };

function stepPrimary(delta) {
  const app = activeApplicator();
  const param = app.params.find((p) => p.id === PRIMARY_PARAM[app.id]);
  if (!param || !delta) return;
  const decimals = (String(param.step).split(".")[1] ?? "").length;
  const value = Number(Math.min(param.max, Math.max(param.min, state.params[app.id][param.id] + delta * param.step)).toFixed(decimals));
  state.params[app.id][param.id] = value;
  renderParams();
  announce(`${param.label} ${value} ${param.unit}`.trim());
  overlayDirty = true;
  wake();
}

function pickApplicator(id) {
  state.applicator = id;
  renderParams();
  syncControls();
}

function cycleColor() {
  state.color = (state.color + 1) % activeBrand().colors.length;
  renderActiveDye();
  renderTool();
}

const SKY_ACTIONS = {
  pen2: () => undo(),
  dial1: (delta) => stepPrimary(delta),
  dial2: (delta) => (delta < 0 ? undo() : unfoldTo(Math.max(0, foldCount() - 1))),
  key1: () => pickApplicator(APPLICATORS[(APPLICATORS.findIndex((a) => a.id === state.applicator) + 1) % APPLICATORS.length].id),
  key2: () => cycleColor(),
  key3: () => togglePreview(),
  key4: () => flip(),
  key5: () => ($("tab-unfold").getAttribute("aria-selected") === "true" ? unfoldTo(Math.max(0, foldCount() - 1)) : addFold("half-v")),
  key6: () => toggleRun(),
};

function release(event) {
  if (event.pointerType === "pen" && sky.ownsPen() && !pointers.has(event.pointerId)) return;
  pointers.delete(event.pointerId);
  if (event.type === "pointercancel") cancelStroke();
  if (pointers.size < 2 && drag?.mode === "pinch") drag = null;
  if (!pointers.size) {
    drag = null;
    endStroke();
  }
}
stage.addEventListener("pointerup", release);
stage.addEventListener("pointercancel", release);
stage.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "pen" && sky.ownsPen()) return;
  hover = null;
  showPen(null);
  overlayDirty = true;
  wake();
});
stage.addEventListener("wheel", (event) => {
  event.preventDefault();
  renderer.camera.distance = Math.min(1200, Math.max(25, renderer.camera.distance * Math.exp(event.deltaY * 0.0012)));
  renderer.updateCamera();
  overlayDirty = true;
  wake();
}, { passive: false });

stage.addEventListener("keydown", (event) => {
  const cam = renderer.camera;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[event.key]) {
    event.preventDefault();
    const [x, y] = arrows[event.key];
    if (event.shiftKey) {
      cam.yaw -= x * 0.12;
      cam.pitch = Math.min(1.55, Math.max(0.06, cam.pitch - y * 0.08));
      renderer.updateCamera();
    } else {
      state.cursor = {
        u: Math.min(model.widthCm, Math.max(0, state.cursor.u + x * (model.flipped ? -1 : 1))),
        v: Math.min(model.heightCm, Math.max(0, state.cursor.v + y)),
      };
      announce(`Applicator at ${state.cursor.u.toFixed(0)} by ${state.cursor.v.toFixed(0)} cm`);
    }
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (state.tool) return;
    const hit = { hit: true, ...receivingLayer(state.cursor.u, state.cursor.v) };
    checkpoint();
    applyAt(hit, event.timeStamp);
    if (stroke) continueStroke({ hit: true, u: hit.u, v: Math.min(model.heightCm, hit.v + 3) }, event.timeStamp + 400);
    stroke = null;
    shownVersion = -1;
  } else if (event.key === "+" || event.key === "=" || event.key === "-") {
    event.preventDefault();
    cam.distance = Math.min(1200, Math.max(25, cam.distance * (event.key === "-" ? 1.15 : 0.87)));
    renderer.updateCamera();
  } else return;
  overlayDirty = true;
  wake();
});

function drawRing(u, v, radius) {
  const points = [];
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const q = renderer.projectSurface(Math.min(model.widthCm, Math.max(0, u + Math.cos(a) * radius)), Math.min(model.heightCm, Math.max(0, v + Math.sin(a) * radius)), model.flipped);
    if (q) points.push(q);
  }
  return points;
}

const rgb = (color) => `rgb(${color.join(",")})`;

function haloLine(ctx, points, { dash = [], width = 1.5, color = renderer.palette.fg, halo = true } = {}) {
  if (points.length < 2) return;
  const passes = halo ? [[renderer.palette.tone0, width + 1.5], [color, width]] : [[color, width]];
  for (const [paint, lineWidth] of passes) {
    ctx.beginPath();
    ctx.setLineDash(dash);
    ctx.strokeStyle = rgb(paint);
    ctx.lineWidth = lineWidth;
    points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

function aim() {
  if (hover && !drag) {
    const hit = pickSilk(hover.x, hover.y);
    return hit.hit ? hit : null;
  }
  return document.activeElement === stage && state.cursor ? state.cursor : null;
}

const painting = () => !state.tool && state.pointer === "paint";

function drawOverlay(at) {
  const dpr = overlay.width / Math.max(1, overlay.clientWidth);
  overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
  overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
  overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (stroke?.points) {
    const pts = stroke.kind === "crease" ? [stroke.points[0], stroke.points.at(-1)] : stroke.points;
    haloLine(overlayCtx, pts.map((p) => renderer.projectSurface(p.u, p.v, model.flipped)).filter(Boolean), { dash: [6, 4] });
  }
  if (at && painting()) haloLine(overlayCtx, drawRing(at.u, at.v, reticleRadius()));
  else if (at && state.tool) haloLine(overlayCtx, drawRing(at.u, at.v, 0.6));
}

let previewTurn = { key: "", turned: false };

function previewTurned(width) {
  const w = model.widthCm, h = model.heightCm;
  const key = `${w}x${h}:${width}:${innerWidth}x${innerHeight}`;
  if (previewTurn.key !== key) {
    const besideStage = $("dry-preview").offsetTop === $("stage-wrap").offsetTop;
    const height = $("dry-preview-frame").clientHeight + (besideStage ? document.querySelector(".sd-studio-dock").offsetHeight : 0);
    previewTurn = { key, turned: w !== h && (h > w) !== (height > width) };
  }
  return previewTurn.turned;
}

function previewLayout(width, height) {
  const pad = 12;
  const w = model.widthCm, h = model.heightCm;
  const upright = Math.min((width - pad * 2) / w, (height - pad * 2) / h);
  const sideways = Math.min((width - pad * 2) / h, (height - pad * 2) / w);
  const turned = previewTurned(width);
  const scale = Math.max(0.01, turned ? sideways : upright);
  const ox = (width - (turned ? h : w) * scale) / 2;
  const oy = (height - (turned ? w : h) * scale) / 2;
  const at = turned ? (u, v) => [ox + v * scale, oy + (w - u) * scale] : (u, v) => [ox + u * scale, oy + v * scale];
  return { turned, scale, ox, oy, at };
}

function refreshDryImage(now) {
  sim.renderDryPreview(dryTextures.front, dryTextures.back);
  const side = state.previewSide === "back" ? dryTextures.back : dryTextures.front;
  dryCanvas.getContext("2d").putImageData(new ImageData(side, sim.nx, sim.ny), 0, 0);
  previewVersion = sim.version;
  previewAt = now;
}

function drawPreview(at) {
  const canvas = $("dry-preview-canvas");
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = rgb(renderer.table);
  ctx.fillRect(0, 0, width, height);
  const layout = previewLayout(width, height);
  ctx.save();
  ctx.translate(layout.ox, layout.oy + (layout.turned ? model.widthCm * layout.scale : 0));
  if (layout.turned) ctx.rotate(-Math.PI / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(dryCanvas, 0, 0, model.widthCm * layout.scale, model.heightCm * layout.scale);
  ctx.restore();
  if (state.previewCreases) {
    const folds = foldCount();
    for (const segment of creases) {
      if (segment.stage < folds) haloLine(ctx, [layout.at(...segment.a), layout.at(...segment.b)], { dash: [4, 4], width: 1, color: renderer.palette.fgMuted, halo: false });
    }
  }
  if (!at || !painting() || anim.active) return;
  const points = stackLandingPoints(model, sim, at.u, at.v);
  const spot = reticleRadius() * layout.scale;
  points.forEach(({ u, v }, k) => {
    const [x, y] = layout.at(u, v);
    const ring = [];
    const radius = k === 0 ? Math.max(5, spot) : 5;
    for (let s = 0; s <= 24; s++) ring.push([x + Math.cos((s / 24) * Math.PI * 2) * radius, y + Math.sin((s / 24) * Math.PI * 2) * radius]);
    haloLine(ctx, ring);
    haloLine(ctx, [[x - 2, y], [x + 2, y]]);
    haloLine(ctx, [[x, y - 2], [x, y + 2]]);
  });
}

const DRY_NOW_FRAME_MS = 27;
const DRY_NOW_TEXTURE_MS = 120;
const DRY_NOW_PREVIEW_MS = 250;
const GPU_FRAME_MS = 8;
const GPU_DRY_NOW_MS = 20;
const GPU_CATCH_UP_S = 0.25;
let gpu = null;
let gpuOwed = 0;
let frame = 0;
let last = 0;
let statusAt = 0;
let texturedAt = 0;
let chromeMs = 6;

function wake() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
}

function physicsRunning() {
  return state.speed !== "pause" && sim.wet;
}

function tick(now) {
  frame = 0;
  const started = performance.now();
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
  last = now;
  let busy = stepAnimation(dt);
  let fastForward = false;
  let physicsMs = 0;
  if (physicsRunning() && !anim.active) {
    const speed = SPEEDS.find((s) => s.id === state.speed);
    fastForward = speed.rate === Infinity;
    const seconds = fastForward ? 1800 : speed.rate * dt;
    if (gpu?.ready && !stroke) {
      gpuOwed += dt;
      if (!gpu.busy) {
        const wall = gpuOwed;
        const due = fastForward ? seconds : speed.rate * Math.min(wall, GPU_CATCH_UP_S);
        const running = sim;
        gpuOwed = 0;
        gpu.run(running, due, fastForward ? GPU_DRY_NOW_MS : GPU_FRAME_MS).then((done) => {
          if (running === sim) landed(done, wall, fastForward);
        });
      }
    } else {
      const budget = fastForward ? Math.min(24, Math.max(6, DRY_NOW_FRAME_MS - chromeMs)) : 9;
      const physicsStart = performance.now();
      const done = sim.advance(seconds, budget);
      physicsMs = performance.now() - physicsStart;
      landed(done, dt, fastForward);
    }
    busy = true;
  }
  const holdTexture = fastForward && sim.wet && now - texturedAt < DRY_NOW_TEXTURE_MS;
  if (sim.version !== shownVersion && !holdTexture) {
    sim.renderTexture(textures.front, textures.back, textures.wet);
    renderer.uploadTextures(textures.front, textures.back, textures.wet, sim.nx, sim.ny);
    shownVersion = sim.version;
    texturedAt = now;
    overlayDirty = true;
  }
  if (poseDirty) {
    poseMesh(mesh, model, anim);
    renderer.updatePose();
    poseDirty = false;
  }
  renderer.render({ heat: state.heat, translucency: fabric.translucency, luster: fabric.luster, sizeCm: [model.widthCm, model.heightCm], flipped: model.flipped });
  const at = aim();
  drawOverlay(at);
  if (penDirty) renderTool();
  if (state.preview) {
    if (sim.version !== previewVersion && (!busy || now - previewAt > (fastForward ? DRY_NOW_PREVIEW_MS : 90))) refreshDryImage(now);
    drawPreview(at);
  }
  overlayDirty = false;
  if (now - statusAt > 250 || !busy) {
    statusAt = now;
    renderStatus();
  }
  if (fastForward) chromeMs += (performance.now() - started - physicsMs - chromeMs) * 0.2;
  if (busy) wake();
  else last = 0;
}

function landed(done, wallSeconds, dryNow) {
  if (done == null) return;
  realRate = realRate * 0.9 + (done / wallSeconds) * 0.1;
  if (!sim.wet) finishedDrying(dryNow);
  wake();
}

function finishedDrying(dryNow) {
  if (dryNow) {
    state.speed = state.lastSpeed;
    syncControls();
  }
  announce(`Dry after ${((sim.lastDryTime ?? 0) / 60).toFixed(0)} minutes`);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  } else wake();
});
document.addEventListener("sd:theme", () => {
  renderer.refreshTheme();
  wake();
});
new ResizeObserver(() => {
  renderer.resize();
  sky.resized();
  wake();
}).observe($("stage-wrap"));
new ResizeObserver(wake).observe($("dry-preview-frame"));

function renderStatus() {
  const s = sim.stats();
  const weave = fabricOf(state.weave);
  const folds = foldCount();
  write($("st-silk"), `${state.momme} mm ${weave.name} · ${fabric.gsm.toFixed(1)} g/m²`);
  write($("st-size"), `${model.widthCm} × ${model.heightCm} cm · ${folds ? `${plural(folds, "fold")} (${layerCount()} layers)` : "Unfolded"}`);
  write($("st-wet"), `Wet ${s.wetAreaPct.toFixed(0)}% · saturation ${s.saturationPct.toFixed(0)}% · ${MOUNTS.find((m) => m.id === model.mount).name}${model.flipped ? ", back up" : ""}`);
  write($("st-time"), `${formatTime(s.elapsed)} · ${s.appliedMl.toFixed(2)} mL applied · ${gpu?.ready ? "WebGPU" : "CPU"}`);
  const speed = SPEEDS.find((x) => x.id === state.speed);
  const evap = evaporationRate(sim.conditions) * sim.calibration.evaporationScale * 3600 * 1e4;
  let hint = `Evaporation ${evap.toFixed(0)} mL/m² an hour from each open face.`;
  if (physicsRunning() && speed.rate !== Infinity && realRate > 0 && realRate < speed.rate * 0.8) hint += ` Running at ${realRate.toFixed(0)}x while the silk is this wet.`;
  if (!s.wet) hint += " The silk is dry.";
  write($("dry-hint"), hint);
  write($("unfold-hint"), folds ? `Folded in ${layerCount()} layers. Unfold to see how the dye bled through.` : model.flipped ? "Back side up." : "Front side up.");
  const badge = $("preview-state");
  write(badge, s.wet ? "Projected dry" : "Dry");
  badge.dataset.tone = s.wet ? "pending" : "success";
  $("dry-preview-canvas").setAttribute("aria-label", `Unfolded silk ${state.previewSide}, ${s.wet ? "projected dry" : "dry"}${folds && state.previewCreases ? `, with ${plural(folds, "crease")}` : ""}`);
}

function renderParams() {
  const app = activeApplicator();
  const fields = app.params.map((p) => ({ ...p, value: state.params[app.id][p.id], key: p.id }));
  if (app.dyed) fields.push({ ...DEPTH, value: state.depth, key: "depth" });
  $("params").replaceChildren(...fields.map((p) => {
    const id = `param-${p.key}`;
    const output = element("output", { for: id }, `${p.value} ${p.unit}`.trim());
    const input = element("input", { className: "sd-slider", type: "range", id, min: p.min, max: p.max, step: p.step, value: p.value });
    input.addEventListener("input", () => {
      const value = Number(input.value);
      if (p.key === "depth") state.depth = value;
      else state.params[app.id][p.key] = value;
      write(output, `${value} ${p.unit}`.trim());
      overlayDirty = true;
      wake();
    });
    const label = element("label", { className: "sd-field" });
    const head = element("span", { className: "sd-field-label" }, p.label + " ");
    head.append(output);
    label.append(head, input);
    return label;
  }));
}

function renderRack() {
  const brand = activeBrand();
  const rack = $("rack");
  rack.replaceChildren(...brand.colors.map((color, k) => element("button", {
    type: "button", className: "sd-swatch", style: `--who: ${color.hex}`, "aria-label": dyeLabel(color), "aria-pressed": String(k === state.color), "data-color": k,
  })));
  renderActiveDye();
}

function renderActiveDye() {
  const color = activeColor();
  const chip = element("i", { className: "sd-swatch-chip", style: `--who: ${color.hex}` });
  const label = element("b", {}, dyeLabel(color));
  $("active-dye").replaceChildren(chip, label, document.createTextNode(CHEMISTRY[color.chemistry]?.label ?? ""));
  for (const button of $("rack").children) button.setAttribute("aria-pressed", String(Number(button.dataset.color) === state.color));
}

function renderTool() {
  const app = activeApplicator();
  const chip = $("tool-chip");
  let text;
  if (state.pointer === "orbit") text = "Orbit: drag to turn the table";
  else if (state.tool === "crease") text = "Draw a crease line across the silk";
  else if (state.tool === "scissors") text = "Cut along a line";
  else text = app.dyed ? `${app.name} · ${dyeLabel(activeColor())}` : app.name;
  if (penShown) text += ` · ${penReading(penShown)}`;
  else if (sky.phase === "paused") text += " · Sky paused";
  else if (sky.phase === "streaming" && skyDevice) text += ` · Sky · ${skyDevice}`;
  penDirty = false;
  chip.hidden = !(app.dyed && !state.tool && state.pointer === "paint");
  chip.style.setProperty("--who", activeColor().hex);
  write($("tool-text"), text);
}

function syncControls() {
  const weave = fabricOf(state.weave);
  const momme = $("momme");
  momme.min = weave.momme[0];
  momme.max = weave.momme[1];
  momme.value = state.momme;
  write($("momme-out"), `${state.momme} mm`);
  write($("fabric-out"), `${fabric.gsm.toFixed(1)} g/m² · ${fabric.thicknessMm.toFixed(3)} mm`);
  $("weave").value = state.weave;
  $("size").value = state.size;
  $("width").value = state.widthCm;
  $("height").value = state.heightCm;
  $("pretreat").value = state.pretreat;
  $("damp-field").hidden = state.pretreat !== "damp";
  write($("damp-out"), `${state.damp}%`);
  renderSeg($("mount"), MOUNTS, model?.mount ?? "flat", (id) => {
    if (id !== "flat" && model.stages.length) anim.target = 0;
    setMount(id);
  });
  if (model) {
    $("fold").value = model.preset;
    for (const out of document.querySelectorAll("[data-fold-stack]")) write(out, stackText());
  }
  $("crease").setAttribute("aria-pressed", String(state.tool === "crease"));
  $("scissors").setAttribute("aria-pressed", String(state.tool === "scissors"));
  renderSeg($("pointer"), [{ id: "orbit" }, { id: "paint" }], state.pointer, setPointer);
  $("stage-wrap").dataset.pointer = state.pointer;
  renderSeg($("applicator"), APPLICATORS, state.applicator, (id) => {
    state.applicator = id;
    renderParams();
    syncControls();
  });
  renderSeg($("speed"), SPEEDS, state.speed, (id) => {
    if (id !== "pause" && id !== "dry") state.lastSpeed = id;
    state.speed = id;
    syncControls();
    wake();
  });
  $("run").setAttribute("aria-pressed", String(state.speed !== "pause"));
  renderSeg($("air"), AIRFLOW, state.air, (id) => {
    state.air = id;
    sim.conditions = conditions();
    syncControls();
  });
  write($("temp-out"), `${state.tempC} °C`);
  write($("rh-out"), `${state.humidityPct}% RH`);
  $("hang").checked = model?.mount === "hang";
  $("heat").checked = state.heat;
  $("dry-preview").hidden = !state.preview;
  $("workspace").dataset.preview = String(state.preview);
  for (const button of document.querySelectorAll("[data-preview-toggle]")) button.setAttribute("aria-pressed", String(state.preview));
  renderSeg($("preview-side"), [], state.previewSide, (id) => {
    state.previewSide = id;
    previewVersion = -1;
    syncControls();
    wake();
  });
  $("preview-creases").checked = state.previewCreases;
  renderSeg($("ring"), Object.entries(RING_SHARPNESS).map(([id, r]) => ({ id, name: r.label })), state.ring, (id) => {
    state.ring = id;
    syncControls();
  });
  renderTool();
}

function setPointer(id) {
  state.pointer = id;
  if (id === "orbit") state.tool = null;
  syncControls();
  overlayDirty = true;
  wake();
}

function setTool(tool) {
  state.tool = state.tool === tool ? null : tool;
  if (state.tool) state.pointer = "paint";
  syncControls();
  overlayDirty = true;
  wake();
}

fillSelect($("weave"), FABRICS, state.weave);
fillSelect($("size"), [...SIZE_PRESETS, { id: "custom", name: "Custom size" }], state.size);
fillSelect($("pretreat"), PRETREATMENTS, state.pretreat);
fillSelect($("fold"), [...FOLD_PRESETS, { id: "custom", name: "Custom stack" }], "flat");
$("fold").querySelector('[value="custom"]').disabled = true;
fillSelect($("brand"), DYE_BRANDS.map((b) => ({ id: b.id, name: b.short })), state.brand);
fillSelect($("custom-chemistry"), Object.entries(CHEMISTRY).map(([id, c]) => ({ id, name: c.label })), "leveling");

$("weave").addEventListener("change", (event) => {
  state.weave = event.target.value;
  const weave = fabricOf(state.weave);
  state.momme = Math.min(weave.momme[1], Math.max(weave.momme[0], state.momme));
  updateFabric();
});
$("momme").addEventListener("input", (event) => {
  state.momme = Number(event.target.value);
  updateFabric();
});
$("size").addEventListener("change", (event) => {
  const preset = SIZE_PRESETS.find((p) => p.id === event.target.value);
  if (!preset) {
    state.size = "custom";
    $("width").focus();
    return;
  }
  replaceSilk(preset.widthCm, preset.heightCm, preset.id);
});
for (const id of ["width", "height"]) {
  $(id).addEventListener("change", (event) => {
    const value = Math.round(Math.min(SIZE_LIMITS.max, Math.max(SIZE_LIMITS.min, Number(event.target.value) || SIZE_LIMITS.min)));
    const next = { widthCm: state.widthCm, heightCm: state.heightCm, [id === "width" ? "widthCm" : "heightCm"]: value };
    replaceSilk(next.widthCm, next.heightCm, sizeOf(next));
  });
}
function soak() {
  const spec = pretreatmentOf(state.pretreat);
  const waterFraction = spec.water ?? state.damp / 100;
  if (!waterFraction && !spec.salt) return;
  checkpoint();
  sim.pretreat({ waterFraction, salt: spec.salt });
  shownVersion = -1;
  wake();
}
$("pretreat").addEventListener("change", (event) => {
  state.pretreat = event.target.value;
  syncControls();
  soak();
});
$("damp").addEventListener("input", (event) => {
  state.damp = Number(event.target.value);
  write($("damp-out"), `${state.damp}%`);
});
$("damp").addEventListener("change", soak);
$("fold").addEventListener("change", (event) => setFold(event.target.value));
for (const button of document.querySelectorAll("[data-add-fold]")) button.addEventListener("click", () => addFold(button.dataset.addFold));
for (const button of document.querySelectorAll("[data-unfold]")) button.addEventListener("click", () => unfoldTo(button.dataset.unfold === "one" ? Math.max(0, foldCount() - 1) : 0));
$("crease").addEventListener("click", () => setTool("crease"));
$("scissors").addEventListener("click", () => setTool("scissors"));
$("flip").addEventListener("click", flip);
$("flip-side").addEventListener("click", flip);
for (const button of document.querySelectorAll("[data-cut]")) {
  button.addEventListener("click", () => {
    checkpoint();
    ({ corners: trimCorners, bias: trimBias, restore: restoreMask })[button.dataset.cut](sim);
    syncVertexMask(mesh, sim);
    settle();
    poseDirty = true;
    shownVersion = -1;
    wake();
  });
}
$("brand").addEventListener("change", (event) => {
  state.brand = event.target.value;
  state.color = 0;
  renderRack();
  renderTool();
});
$("rack").addEventListener("click", (event) => {
  const button = event.target.closest(".sd-swatch");
  if (!button) return;
  state.color = Number(button.dataset.color);
  renderActiveDye();
  renderTool();
});
$("temp").addEventListener("input", (event) => {
  state.tempC = Number(event.target.value);
  sim.conditions = conditions();
  syncControls();
});
$("rh").addEventListener("input", (event) => {
  state.humidityPct = Number(event.target.value);
  sim.conditions = conditions();
  syncControls();
});
$("hang").addEventListener("change", (event) => {
  if (event.target.checked && model.stages.length) anim.target = 0;
  setMount(event.target.checked ? "hang" : "flat");
});
$("heat").addEventListener("change", (event) => {
  state.heat = event.target.checked;
  wake();
});
function toggleRun() {
  state.speed = state.speed === "pause" ? state.lastSpeed : "pause";
  syncControls();
  wake();
}

function togglePreview() {
  state.preview = !state.preview;
  previewVersion = -1;
  syncControls();
  wake();
}

$("run").addEventListener("click", toggleRun);
$("undo").addEventListener("click", undo);
$("sky-attach").addEventListener("click", () => sky.toggle());
for (const button of document.querySelectorAll("[data-preview-toggle]")) button.addEventListener("click", togglePreview);
$("preview-creases").addEventListener("change", (event) => {
  state.previewCreases = event.target.checked;
  renderStatus();
  wake();
});
$("reset").addEventListener("click", () => {
  checkpoint();
  sim.reset();
  Object.assign(model, { stages: [], preset: "flat", flipped: false });
  restage();
  syncVertexMask(mesh, sim);
  Object.assign(anim, { progress: 0, target: 0, flip: 0 });
  setMount("flat");
  poseDirty = true;
  shownVersion = -1;
  settle();
  if (framedFolds) frameFolds("keep");
  wake();
  announce("Fresh silk. Undo brings the last one back.");
});
for (const button of document.querySelectorAll("[data-cam]")) {
  button.addEventListener("click", () => {
    renderer.fit(mesh.bounds, button.dataset.cam === "reset" ? "angle" : button.dataset.cam);
    overlayDirty = true;
    wake();
  });
}
document.addEventListener("sd:tab", () => {
  if (state.tool) setTool(state.tool);
});

const customBrand = $("custom-brand");
function fillCustomBrands() {
  fillSelect(customBrand, [...DYE_BRANDS.map((b) => ({ id: b.id, name: b.short })), { id: "new", name: "New dye line" }], state.brand);
}
customBrand.addEventListener("change", () => {
  $("custom-line-field").hidden = customBrand.value !== "new";
});
$("custom-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  let brandId = data.get("brand");
  if (brandId === "new") {
    const name = String(data.get("line") || "").trim();
    if (!name) {
      toast("Name the new dye line", { tone: "warning" });
      return;
    }
    const chem = String(data.get("chemistry"));
    const kind = { reactive: "reactive", steam: "steam", pigment: "pigment" }[chem] ?? "acid";
    brandId = addBrand({ name, kind, viscosity: kind === "pigment" ? 1.6 : 1 }).id;
  }
  const color = addColor(brandId, { code: String(data.get("code") || "").trim(), name: String(data.get("name")).trim(), hex: String(data.get("hex")), chemistry: String(data.get("chemistry")) });
  state.brand = brandId;
  state.color = brandOf(brandId).colors.indexOf(color);
  fillSelect($("brand"), DYE_BRANDS.map((b) => ({ id: b.id, name: b.short })), state.brand);
  renderRack();
  renderTool();
  event.target.closest("dialog").close();
  event.target.reset();
  toast(`Added ${dyeLabel(color)}`, { tone: "success" });
});
document.querySelector('[data-sd-open="custom-dye"]').addEventListener("click", fillCustomBrands);

function measurementFromForm() {
  const data = new FormData($("calibrate-form"));
  return {
    profile: String(data.get("profile") || "My studio").trim(),
    diameterMm: Number(data.get("diameter")),
    minutes: Number(data.get("minutes")),
    tempC: Number(data.get("temp")),
    humidityPct: Number(data.get("rh")),
    ring: state.ring,
  };
}

function renderProfiles() {
  const profiles = loadProfiles();
  $("profiles").replaceChildren(...profiles.map((p) => {
    const row = element("div");
    const load = element("button", { type: "button", className: "sd-btn sd-btn-sm" }, "Load");
    load.addEventListener("click", () => {
      stopVirtualDrop();
      state.calibration = { ...p.calibration };
      sim.calibration = { ...state.calibration };
      write($("calibrate-result"), `Loaded ${p.name}.`);
    });
    row.append(element("span", {}, p.name), load);
    return row;
  }));
}

function describeCalibration(result) {
  const c = result.calibration;
  return `Baseline model: ${result.baseline.diameterMm.toFixed(0)} mm, dry in ${result.baseline.dryMinutes.toFixed(0)} minutes. Calibrated: ${result.predicted.diameterMm.toFixed(0)} mm, ${result.predicted.dryMinutes.toFixed(0)} minutes. Permeability ×${c.permeabilityScale.toFixed(2)}, evaporation ×${c.evaporationScale.toFixed(2)}, strike ×${c.strikeScale.toFixed(2)}, ring ×${c.coffeeRingScale.toFixed(2)}.`;
}

$("calibrate-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const button = $("apply-calibration");
  if (button.getAttribute("aria-busy") === "true") return;
  button.setAttribute("aria-busy", "true");
  write($("calibrate-result"), "Running the swatch model…");
  setTimeout(() => {
    const m = measurementFromForm();
    const result = solveCalibration({ weaveId: state.weave, momme: state.momme, measurement: { diameterMm: m.diameterMm, dryMinutes: m.minutes, ring: m.ring, tempC: m.tempC, humidityPct: m.humidityPct } });
    stopVirtualDrop();
    state.calibration = result.calibration;
    sim.calibration = { ...result.calibration };
    write($("calibrate-result"), describeCalibration(result));
    button.removeAttribute("aria-busy");
  }, 40);
});
$("save-profile").addEventListener("click", () => {
  const m = measurementFromForm();
  saveProfile({ name: m.profile || "My studio", calibration: state.calibration, measurement: m });
  renderProfiles();
  write($("calibrate-result"), `Saved ${m.profile}.`);
});
function stopVirtualDrop() {
  if (!virtualDrop) return;
  clearTimeout(virtualDrop.timer);
  virtualDrop = null;
  $("virtual-drop").removeAttribute("aria-busy");
}

$("virtual-drop").addEventListener("click", () => {
  if (virtualDrop) return;
  const m = measurementFromForm();
  const swatch = dropOnSwatch({ fabric: { ...fabric }, calibration: state.calibration, conditions: { tempC: m.tempC, humidityPct: m.humidityPct, airflow: 1 } });
  const job = (virtualDrop = { timer: 0 });
  $("virtual-drop").setAttribute("aria-busy", "true");
  write($("calibrate-result"), "Drying a virtual 1 mL drop on a flat, dry swatch of this silk…");
  const run = () => {
    if (virtualDrop !== job) return;
    swatch.advance(1800, 12);
    if (swatch.wet) {
      job.timer = setTimeout(run, 0);
      return;
    }
    stopVirtualDrop();
    const text = `Virtual drop dried to ${spotDiameterMm(swatch).toFixed(0)} mm in ${((swatch.lastDryTime ?? 0) / 60).toFixed(0)} minutes. You measured ${m.diameterMm} mm in ${m.minutes} minutes.`;
    write($("calibrate-result"), text);
    toast(text, { timeout: 6000 });
  };
  run();
});
for (const opener of document.querySelectorAll('[data-sd-open="calibrate"]')) opener.addEventListener("click", renderProfiles);

function fillRecipe() {
  const s = sim.stats();
  const pre = pretreatmentOf(state.pretreat);
  write($("recipe-silk"), `${model.widthCm} × ${model.heightCm} cm ${fabricOf(state.weave).name}, ${state.momme} mm: ${s.silkGrams.toFixed(1)} g dry. Pre-treatment: ${pre.name.toLowerCase()}. Total dye ${s.owgPct.toFixed(2)}% OWG.`);
  const rows = [...sim.ledger.values()];
  if (!rows.length) {
    const empty = element("tr");
    empty.append(element("td", { colSpan: 4 }, "No dye applied yet."));
    $("recipe-rows").replaceChildren(empty);
  } else {
    $("recipe-rows").replaceChildren(...rows.map((row) => {
      const tr = element("tr");
      const name = element("td");
      name.append(element("i", { className: "sd-swatch-chip", style: `--who: ${row.hex}` }), document.createTextNode(`${row.brand} ${row.code ? row.code + " " : ""}${row.name}`));
      tr.append(name, element("td", { className: "sd-studio-num" }, row.ml.toFixed(2)), element("td", { className: "sd-studio-num" }, row.grams.toFixed(3)), element("td", { className: "sd-studio-num" }, s.silkGrams ? ((100 * row.grams) / s.silkGrams).toFixed(2) : "0"));
      return tr;
    }));
  }
  const used = new Set(rows.map((r) => r.brand));
  write($("recipe-fix"), DYE_BRANDS.filter((b) => used.has(b.short) && b.fixation).map((b) => `${b.short}: ${b.fixation}.`).join(" ") || "Fix the dye the way its maker asks before the first rinse.");
}
$("recipe-open").addEventListener("click", fillRecipe);
$("download").addEventListener("click", () => {
  const scale = Math.max(1, Math.floor(900 / Math.max(sim.nx * 2, sim.ny)));
  const gap = 24;
  const canvas = document.createElement("canvas");
  canvas.width = sim.nx * scale * 2 + gap * 3;
  canvas.height = sim.ny * scale + gap * 2 + 28;
  const ctx = canvas.getContext("2d");
  const p = renderer.palette;
  ctx.fillStyle = rgb(p.tone1);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const side = document.createElement("canvas");
  side.width = sim.nx;
  side.height = sim.ny;
  [textures.front, textures.back].forEach((data, k) => {
    side.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data), sim.nx, sim.ny), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(side, gap + k * (sim.nx * scale + gap), gap + 28, sim.nx * scale, sim.ny * scale);
    ctx.fillStyle = rgb(p.fg);
    ctx.font = `500 16px ${getComputedStyle(document.body).fontFamily}`;
    ctx.fillText(k ? "Back" : "Front", gap + k * (sim.nx * scale + gap), gap + 16);
  });
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = element("a", { href: url, download: "silk-dye.png" });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, "image/png");
});

if (renderer.mode !== "webgl") {
  const notice = $("notice");
  notice.hidden = false;
  notice.textContent = renderer.mode === "canvas"
    ? "This browser cannot draw the studio in 3D here, so it shows the silk flat from above. Folds still bleed dye between layers."
    : "This browser cannot draw the studio table.";
}
stage.addEventListener("webglcontextrestored", () => {
  shownVersion = -1;
  poseDirty = true;
  wake();
});

renderRack();
renderParams();
buildSilk();
wake();
createGpuAccelerator().then((accelerator) => {
  gpu = accelerator;
  renderStatus();
}, () => {});
