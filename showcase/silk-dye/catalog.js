export const GSM_PER_MOMME = 4.34;
export const WATER_PICKUP_ML_PER_G = 3.5;

export const FABRICS = [
  { id: "habotai", name: "Habotai (China Silk)", momme: [1, 10], defaultMomme: 6, porosity: 0.6, capillaryRadiusUm: 4.2, anisotropy: 1.15, zBleed: 1.6, translucency: 1, drape: 1, luster: 0.55 },
  { id: "chiffon", name: "Chiffon", momme: [2, 10], defaultMomme: 6, porosity: 0.74, capillaryRadiusUm: 6.5, anisotropy: 1, zBleed: 2.4, translucency: 1.25, drape: 0.6, luster: 0.3 },
  { id: "crepe", name: "Crepe de Chine", momme: [6, 10], defaultMomme: 10, porosity: 0.55, capillaryRadiusUm: 3.4, anisotropy: 0.92, zBleed: 1.1, translucency: 0.8, drape: 0.85, luster: 0.25 },
  { id: "charmeuse", name: "Charmeuse", momme: [6, 10], defaultMomme: 10, porosity: 0.48, capillaryRadiusUm: 3.8, anisotropy: 1.6, zBleed: 0.7, translucency: 0.7, drape: 0.75, luster: 0.92 },
  { id: "pongee", name: "Pongee", momme: [4, 10], defaultMomme: 5, porosity: 0.58, capillaryRadiusUm: 4.6, anisotropy: 1.25, zBleed: 1.4, translucency: 0.95, drape: 1.2, luster: 0.4 },
];

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function fabricOf(id) {
  return FABRICS.find((f) => f.id === id) ?? FABRICS[0];
}

export function computeFabricPhysics(weaveId, momme) {
  const weave = fabricOf(weaveId);
  const mm = clamp(momme, 1, 10);
  const gsm = mm * GSM_PER_MOMME;
  const thicknessMm = 0.012 + mm * 0.0055;
  const porosity = clamp(weave.porosity - 0.012 * (mm - 6), 0.3, 0.9);
  const thicknessRatio = thicknessMm / 0.045;
  return {
    weaveId: weave.id,
    momme: mm,
    gsm,
    thicknessMm,
    porosity,
    capillaryRadiusUm: weave.capillaryRadiusUm * Math.pow(6 / mm, 0.3),
    warpWeftAnisotropy: weave.anisotropy,
    zBleedConductance: weave.zBleed / (thicknessRatio * thicknessRatio),
    capacityMlPerM2: gsm * WATER_PICKUP_ML_PER_G * (porosity / 0.6),
    translucency: clamp(((11 - mm) / 10) * weave.translucency, 0, 1),
    drapeStiffness: weave.drape * Math.pow(thicknessRatio, 3),
    luster: weave.luster,
  };
}

export const CHEMISTRY = {
  leveling: { label: "Leveling acid", diffusivity: 1, strikeRate: 0.0004, saltSensitivity: 0.55 },
  milling: { label: "Milling acid", diffusivity: 0.72, strikeRate: 0.0008, saltSensitivity: 0.38 },
  "pre-metallized": { label: "Pre-metallized acid", diffusivity: 0.48, strikeRate: 0.0015, saltSensitivity: 0.22 },
  reactive: { label: "Fiber reactive (MX)", diffusivity: 0.9, strikeRate: 0.0002, saltSensitivity: 0.85 },
  steam: { label: "Steam-set silk dye", diffusivity: 1.1, strikeRate: 0.0003, saltSensitivity: 0.6 },
  pigment: { label: "Pigment and binder", diffusivity: 0.32, strikeRate: 0.0001, saltSensitivity: 0.15 },
};

const dye = (code, name, hex, chemistry, extra = {}) => ({ code, name, hex, chemistry, ...extra });

export const DYE_BRANDS = [
  {
    id: "dharma-acid",
    name: "Dharma Trading Co. Professional Acid Dyes",
    short: "Dharma acid",
    kind: "acid",
    viscosity: 1,
    fixation: "Steam 30 to 45 minutes, or simmer with white vinegar",
    colors: [
      dye("#401", "Brilliant Yellow", "#f6d21a", "leveling"),
      dye("#402", "Fire Engine Red", "#d3242d", "leveling"),
      dye("#403", "Flamingo Pink", "#f07d9b", "leveling"),
      dye("#404", "Sapphire Blue", "#1d4fa6", "milling"),
      dye("#405", "Deep Purple", "#4a2470", "milling"),
      dye("#406", "Fluorescent Fuchsia", "#e6278b", "leveling"),
      dye("#407", "Caribbean Blue", "#17a2c6", "milling"),
      dye("#408", "Teal Green", "#0d7d79", "milling"),
      dye("#409", "Dark Navy", "#1b2341", "pre-metallized"),
      dye("#410", "Kelly Green", "#2d993d", "milling"),
      dye("#411", "Deep Magenta", "#9e1a5d", "leveling"),
      dye("#412", "Pink Orchid", "#d061a8", "leveling"),
      dye("#413", "True Black", "#1b1b1e", "pre-metallized"),
      dye("#420", "Golden Straw", "#d6a240", "leveling"),
      dye("#430", "Persimmon", "#e0552a", "leveling"),
      dye("#440", "Oxblood Red", "#6c1a23", "pre-metallized"),
    ],
  },
  {
    id: "procion-mx",
    name: "Dharma Fiber Reactive Procion MX",
    short: "Procion MX",
    kind: "reactive",
    viscosity: 1,
    fixation: "Cold batch 24 hours on soda-ash silk, then rinse",
    colors: [
      dye("MX-8G", "Lemon Yellow", "#f2df1f", "reactive"),
      dye("MX-3R", "Golden Yellow", "#eea21d", "reactive"),
      dye("MX-2R", "Orange", "#ea6a1f", "reactive"),
      dye("MX-5B", "Red", "#c6203b", "reactive"),
      dye("MX-8B", "Fuchsia", "#d21f78", "reactive"),
      dye("MX-G", "Turquoise", "#0e9eb4", "reactive"),
      dye("MX-R", "Blue", "#2350af", "reactive"),
      dye("MX-CWA", "Black", "#1d1c20", "reactive", { split: true }),
    ],
  },
  {
    id: "jacquard-silk",
    name: "Jacquard Silk Colors",
    short: "Silk Colors",
    kind: "steam",
    viscosity: 0.92,
    fixation: "Steam 1 hour after the piece is dry",
    colors: [
      dye("", "Sun Yellow", "#f4cf1c", "steam"),
      dye("", "Golden Yellow", "#eba320", "steam"),
      dye("", "Scarlet", "#d8302a", "steam"),
      dye("", "Magenta", "#c71f72", "steam"),
      dye("", "Violet", "#5b2d8a", "steam"),
      dye("", "Sapphire Blue", "#21499f", "steam"),
      dye("", "Turquoise", "#139fbd", "steam"),
      dye("", "Black", "#1c1c1f", "steam"),
    ],
  },
  {
    id: "dye-na-flow",
    name: "Jacquard Dye-Na-Flow",
    short: "Dye-Na-Flow",
    kind: "pigment",
    viscosity: 1.6,
    fixation: "Iron on the back, silk setting, 3 minutes per area",
    colors: [
      dye("", "Sun Yellow", "#f3d11f", "pigment"),
      dye("", "Golden Yellow", "#eba62a", "pigment"),
      dye("", "Brilliant Red", "#d42a35", "pigment"),
      dye("", "Magenta", "#c32577", "pigment"),
      dye("", "Violet", "#5e3590", "pigment"),
      dye("", "Brilliant Blue", "#1f56b2", "pigment"),
      dye("", "Turquoise", "#14a0b8", "pigment"),
      dye("", "Black", "#1e1e21", "pigment"),
    ],
  },
];

export const dyeLabel = (color) => (color.code ? `${color.code} ${color.name}` : color.name);

export function brandOf(id) {
  return DYE_BRANDS.find((b) => b.id === id) ?? DYE_BRANDS[0];
}

export const PRETREATMENTS = [
  { id: "dry", name: "Dry, untreated", water: 0, strike: { acid: 1, reactive: 0.15, steam: 1, pigment: 1 }, edge: 1, salt: 0 },
  { id: "damp", name: "Damp, pre-wetted", water: null, strike: { acid: 0.9, reactive: 0.15, steam: 0.9, pigment: 0.8 }, edge: 0.6, salt: 0 },
  { id: "acid", name: "Vinegar or citric acid soak", water: 0.25, strike: { acid: 14, reactive: 0.1, steam: 3, pigment: 1 }, edge: 1.5, salt: 0 },
  { id: "soda-ash", name: "Soda ash soak", water: 0.25, strike: { acid: 0.45, reactive: 18, steam: 0.8, pigment: 1 }, edge: 1.1, salt: 0 },
  { id: "salt-bath", name: "Salt bath", water: 0.2, strike: { acid: 1.5, reactive: 4, steam: 1.2, pigment: 1 }, edge: 1.2, salt: 0.18 },
];

export const pretreatmentOf = (id) => PRETREATMENTS.find((p) => p.id === id) ?? PRETREATMENTS[0];

const param = (id, label, min, max, step, value, unit) => ({ id, label, min, max, step, value, unit });

export const APPLICATORS = [
  { id: "dropper", name: "Dropper", stroke: false, dyed: true, params: [param("volumeMl", "Drop volume", 0.05, 5, 0.05, 1, "mL"), param("heightCm", "Drop height", 0, 60, 1, 5, "cm")] },
  { id: "bottle", name: "Bottle", stroke: true, dyed: true, params: [param("tipMm", "Tip", 0.5, 4, 0.1, 1.5, "mm"), param("flowMlS", "Flow", 0.1, 3, 0.1, 0.6, "mL/s")] },
  { id: "brush", name: "Brush", stroke: true, dyed: true, params: [param("widthMm", "Brush width", 2, 50, 1, 12, "mm"), param("loadMl", "Wet load", 0.2, 5, 0.1, 1.5, "mL")] },
  { id: "mist", name: "Mist", stroke: false, dyed: true, params: [param("volumeMl", "Burst", 0.1, 3, 0.1, 0.5, "mL"), param("coneCm", "Cone", 2, 40, 1, 14, "cm")] },
  { id: "salt", name: "Salt", stroke: false, dyed: false, params: [param("grainMm", "Grain", 0.3, 3, 0.1, 1.2, "mm"), param("grains", "Grains a shake", 5, 200, 5, 40, ""), param("spreadCm", "Spread", 1, 30, 1, 6, "cm")] },
  { id: "resist", name: "Resist", stroke: true, dyed: false, params: [param("lineMm", "Gutta line", 1, 6, 0.5, 2, "mm")] },
  { id: "solvent", name: "Solvent", stroke: false, dyed: false, params: [param("volumeMl", "Volume", 0.05, 3, 0.05, 0.5, "mL"), param("alcohol", "Alcohol", 0, 100, 5, 70, "%")] },
];

export const applicatorOf = (id) => APPLICATORS.find((a) => a.id === id) ?? APPLICATORS[0];

export const DEPTH = param("depth", "Depth of shade", 0.25, 6, 0.25, 2, "% OWG");

export const SIZE_PRESETS = [
  { id: "scarf", name: "Scarf 35 × 180 cm", widthCm: 35, heightCm: 180 },
  { id: "bandana", name: "Bandana 55 × 55 cm", widthCm: 55, heightCm: 55 },
  { id: "square", name: "Square scarf 90 × 90 cm", widthCm: 90, heightCm: 90 },
  { id: "yard", name: "45 inch yard 114 × 91 cm", widthCm: 114, heightCm: 91 },
];
export const SIZE_LIMITS = { min: 15, max: 250 };

export const MOUNTS = [
  { id: "flat", name: "Flat" },
  { id: "frame", name: "Frame" },
  { id: "hang", name: "Hang" },
];

export const FOLD_PRESETS = [
  { id: "flat", name: "Flat, no folds" },
  { id: "book-h", name: "Book, across" },
  { id: "book-v", name: "Book, lengthwise" },
  { id: "quarters", name: "Quarters" },
  { id: "accordion-4", name: "Accordion, 4 panels" },
  { id: "triangle", name: "Triangle" },
  { id: "diagonal", name: "Diagonal" },
  { id: "fan", name: "Fan pleats" },
  { id: "scrunch", name: "Scrunch" },
];

export const CUTS = [
  { id: "line", name: "Freehand cut" },
  { id: "corners", name: "Trim corners" },
  { id: "bias", name: "Bias trim" },
  { id: "restore", name: "Restore" },
];

export const AIRFLOW = [
  { id: "still", name: "Still", speed: 1 },
  { id: "breeze", name: "Breeze", speed: 2.2 },
  { id: "fan", name: "Fan", speed: 4.5 },
];

export const SPEEDS = [
  { id: "pause", name: "Pause", rate: 0 },
  { id: "1", name: "1x", rate: 1 },
  { id: "15", name: "15x", rate: 15 },
  { id: "60", name: "60x", rate: 60 },
  { id: "dry", name: "Dry now", rate: Infinity },
];

export function addBrand({ name, kind = "acid", viscosity = 1, fixation = "" }) {
  const id = "custom-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + DYE_BRANDS.length;
  const brand = { id, name, short: name, kind, viscosity, fixation, colors: [] };
  DYE_BRANDS.push(brand);
  return brand;
}

export function addColor(brandId, { code = "", name, hex, chemistry }) {
  const brand = brandOf(brandId);
  const color = dye(code, name, hex, chemistry in CHEMISTRY ? chemistry : "leveling");
  brand.colors.push(color);
  return color;
}

export function addFabric(spec) {
  const fabric = { ...FABRICS[0], ...spec, id: spec.id ?? "custom-" + FABRICS.length };
  FABRICS.push(fabric);
  return fabric;
}

const linear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const encode = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
export const ksOf = (r) => ((1 - r) * (1 - r)) / (2 * r);
export const reflectanceOf = (ks) => 1 + ks - Math.sqrt(ks * ks + 2 * ks);

export const SILK_REFLECTANCE = [0.86, 0.85, 0.79];
export const SILK_KS = SILK_REFLECTANCE.map(ksOf);

export function hexToLinear(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => linear(v / 255));
}

export function dyeAbsorption(color) {
  return hexToLinear(color.hex).map((r, i) => Math.max(0.002, ksOf(Math.max(0.004, Math.min(0.97, r))) - SILK_KS[i]));
}

export const REFERENCE_DEPTH = 0.02;
