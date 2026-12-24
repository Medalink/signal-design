export const FORMAT = new Intl.NumberFormat("en-US");
export const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
export const RARITY_SCHOOL = {
  common: "physical",
  uncommon: "nature",
  rare: "frost",
  epic: "shadow",
  legendary: "fire",
  mythic: "holy",
};
export const SLOT_LABEL = {
  head: "Head",
  neck: "Neck",
  shoulders: "Shoulders",
  chest: "Chest",
  wrist: "Wrist",
  hands: "Hands",
  waist: "Waist",
  legs: "Legs",
  feet: "Feet",
  finger: "Finger",
  trinket: "Trinket",
  weapon: "Weapon",
  reagent: "Reagent",
  consumable: "Consumable",
  scrap: "Salvage",
};

export const EQUIP_SLOTS = [
  { id: "head", label: "Head", side: "left" },
  { id: "neck", label: "Neck", side: "left" },
  { id: "shoulders", label: "Shoulders", side: "left" },
  { id: "chest", label: "Chest", side: "left" },
  { id: "wrist", label: "Wrist", side: "left" },
  { id: "hands", label: "Hands", side: "left" },
  { id: "waist", label: "Waist", side: "right" },
  { id: "legs", label: "Legs", side: "right" },
  { id: "feet", label: "Feet", side: "right" },
  { id: "finger", label: "Finger", side: "right" },
  { id: "trinket", label: "Trinket", side: "right" },
  { id: "weapon", label: "Weapon", side: "right" },
];

export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

export function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function setAttr(el, prev, key, value) {
  if (prev[key] !== value) {
    if (value == null) el.removeAttribute(key);
    else el.setAttribute(key, value);
    prev[key] = value;
  }
}

export function setProp(el, prev, key, value) {
  if (prev[key] !== value) {
    el.style.setProperty(key, value);
    prev[key] = value;
  }
}

export function formatCd(seconds) {
  if (seconds <= 0) return "";
  if (seconds < 1) return seconds.toFixed(1);
  return String(Math.ceil(seconds));
}

export function ensureGlow(el) {
  let glow = el.querySelector(":scope > .sd-glow");
  if (!glow) {
    glow = document.createElement("span");
    glow.className = "sd-glow";
    glow.setAttribute("aria-hidden", "true");
    el.append(glow);
  }
  return glow;
}

export function ensureSurface(el) {
  let surface = el.querySelector(":scope > .sd-game-item-surface");
  if (!surface) {
    surface = document.createElement("span");
    surface.className = "sd-game-item-surface";
    surface.setAttribute("aria-hidden", "true");
    el.prepend(surface);
  }
  return surface;
}

export function popElement(target) {
  if (!target || reducedMotion() || typeof target.animate !== "function") return;
  for (const a of target.getAnimations()) if (a.id === "sd-game-pop") a.cancel();
  const style = getComputedStyle(target);
  const duration = parseFloat(style.getPropertyValue("--sd-game-motion-pop")) || 260;
  const easing = style.getPropertyValue("--sd-game-ease-pop").trim() || "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const anim = target.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.2)", offset: 0.45 }, { transform: "scale(1)" }],
    { duration, easing },
  );
  anim.id = "sd-game-pop";
}

export function reconcileList(container, template, items, getKey, updateItem) {
  if (!container || !template) return;
  const existing = new Map();
  for (const child of [...container.children]) {
    const key = child.dataset.key;
    if (key) existing.set(key, child);
  }
  const seen = new Set();
  let cursor = container.firstElementChild;
  for (let i = 0; i < items.length; i++) {
    const entry = items[i];
    const key = String(getKey(entry, i));
    seen.add(key);
    let node = existing.get(key);
    if (!node) {
      node = template.content.firstElementChild.cloneNode(true);
      node.dataset.key = key;
    }
    if (node !== cursor) {
      container.insertBefore(node, cursor);
    } else {
      cursor = cursor.nextElementSibling;
    }
    updateItem(node, entry, i);
  }
  for (const [key, node] of existing) {
    if (!seen.has(key)) node.remove();
  }
}
