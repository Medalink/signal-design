import { brandOf, computeFabricPhysics, pretreatmentOf } from "./catalog.js";
import { BASELINE_CALIBRATION, createSimulation, evaporationRate, makeInk } from "./physics.js";

export const RING_SHARPNESS = {
  soft: { label: "Soft", coffeeRingScale: 0.45, strikeScale: 0.75 },
  medium: { label: "Medium", coffeeRingScale: 1, strikeScale: 1 },
  sharp: { label: "Sharp", coffeeRingScale: 1.8, strikeScale: 1.35 },
};

const STORAGE_KEY = "sd-silk-dye-profiles";
const PATCH_CM = 36;
const SPREAD_LIMIT_S = 240;

export function dropOnSwatch({ fabric, calibration, conditions, volumeMl = 1 }) {
  const sim = createSimulation({ widthCm: PATCH_CM, heightCm: PATCH_CM, fabric, cellBudget: 72 * 72 });
  sim.calibration = { ...calibration };
  sim.conditions = { ...conditions };
  const brand = brandOf("dharma-acid");
  const ink = makeInk(brand, brand.colors[3], 2, fabric, pretreatmentOf("dry"));
  sim.applyDrop({ u: PATCH_CM / 2, v: PATCH_CM / 2, volumeMl, heightCm: 2, ink });
  return sim;
}

export function spotDiameterMm(sim) {
  const dye = new Float32Array(sim.n);
  for (const set of [sim.boundK, sim.backBoundK, sim.mobileK, sim.backMobileK]) for (const arr of set) for (let i = 0; i < sim.n; i++) dye[i] += arr[i];
  let peak = 0;
  for (let i = 0; i < sim.n; i++) peak = Math.max(peak, dye[i]);
  let cells = 0;
  for (let i = 0; i < sim.n; i++) if (dye[i] > peak * 0.04) cells++;
  return 20 * Math.sqrt((cells * sim.dx * sim.dy) / Math.PI);
}

export function predictSpot({ fabric, calibration, conditions, volumeMl = 1 }) {
  const sim = dropOnSwatch({ fabric, calibration, conditions, volumeMl });
  const capacity = fabric.capacityMlPerM2 / 1e4;
  const wetArea = () => {
    let cells = 0;
    for (let i = 0; i < sim.n; i++) if ((sim.fiber[i] + sim.surface[i]) / capacity > 0.02) cells++;
    return cells * sim.dx * sim.dy;
  };
  let area = 0, steady = 0, lastCheck = 0;
  while (sim.wet && sim.elapsed < SPREAD_LIMIT_S) {
    sim.step(sim.stableDt());
    if (sim.elapsed - lastCheck >= 5) {
      lastCheck = sim.elapsed;
      const next = wetArea();
      steady = next <= area * 1.004 ? steady + 1 : 0;
      area = Math.max(area, next);
      if (steady >= 3) break;
    }
  }
  const water = sim.stats().waterMl;
  const flux = evaporationRate(conditions) * calibration.evaporationScale * (1 + 0.08);
  const rimShare = Math.min(0.5, (2 * Math.sqrt(Math.PI * area) * sim.dx) / Math.max(area, 1e-6));
  const boosted = flux * (1 + 2.5 * calibration.coffeeRingScale * rimShare);
  const drySeconds = sim.elapsed + water / Math.max(1e-12, boosted * area);
  return { diameterMm: 20 * Math.sqrt(area / Math.PI), dryMinutes: drySeconds / 60, areaCm2: area };
}

export function solveCalibration({ weaveId = "habotai", momme = 6, measurement }) {
  const fabric = computeFabricPhysics(weaveId, momme);
  const conditions = { tempC: measurement.tempC, humidityPct: measurement.humidityPct, airflow: 1 };
  const ring = RING_SHARPNESS[measurement.ring] ?? RING_SHARPNESS.medium;
  const calibration = { ...BASELINE_CALIBRATION, coffeeRingScale: ring.coffeeRingScale, strikeScale: ring.strikeScale };
  const baseline = predictSpot({ fabric, calibration, conditions });
  let predicted = baseline;
  for (let round = 0; round < 4; round++) {
    const ratio = measurement.diameterMm / Math.max(1, predicted.diameterMm);
    if (Math.abs(ratio - 1) < 0.03) break;
    calibration.permeabilityScale = Math.min(16, Math.max(0.0625, calibration.permeabilityScale * Math.pow(ratio, 3)));
    predicted = predictSpot({ fabric, calibration, conditions });
  }
  calibration.evaporationScale = Math.min(8, Math.max(0.125, predicted.dryMinutes / Math.max(0.5, measurement.dryMinutes)));
  const final = predictSpot({ fabric, calibration, conditions });
  return { calibration, baseline, predicted: final };
}

export function loadProfiles() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === "string" && p.calibration) : [];
  } catch {
    return [];
  }
}

export function saveProfile(profile) {
  const list = loadProfiles().filter((p) => p.name !== profile.name);
  list.unshift({ ...profile, savedAt: Date.now() });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    return list;
  }
  return list;
}
