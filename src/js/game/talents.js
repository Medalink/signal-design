import { flashGlow } from "../glow.js";
import { gameIcon } from "./icon.js";
import { getTipOwner, hideTip, showTip } from "./tip.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const SCHOOLS = ["fire", "frost", "shadow", "nature", "holy", "blood", "physical"];

const PREFIXES = [
  "Ashen", "Iron", "Cinder", "Rime", "Sunken", "Bell", "Kiln", "Dusk",
  "Briar", "Gilded", "Tempered", "Hollow", "Vesper", "Basalt", "Soot", "Slag",
  "Chime", "Barrow", "Tarnished", "Vault", "Ochre", "Verdigris", "Mourning", "Flint",
];

const NOUNS = [
  "Cadence", "Edge", "Ward", "Pulse", "Seam", "Anchor", "Resonance", "Toll",
  "Loom", "Lattice", "Marrow", "Spire", "Echo", "Shroud", "Hearth", "Lance",
  "Vein", "Chorus", "Sigil", "Coil", "Bellows", "Grasp", "Fold", "Suture",
];

const EFFECTS = [
  "Increases direct {school} damage by {pct}% per rank.",
  "Reduces cooldown of {school} skills by {sec}s per rank.",
  "Critical hits restore {num} resource and trigger an echo.",
  "Extends active {school} effects by {sec}s per rank.",
  "Grants {pct}% haste after striking an enemy below 35% health.",
  "Generates an absorb barrier equal to {pct}% of damage dealt.",
  "Stacks up to 3 times on consecutive hits, boosting resolve.",
  "Lowers threat generation by {pct}% and steadies cast pushback.",
];

const CHOICE_A = [
  { name: "Focused Strike", text: "Single-target hits deal 18% more damage." },
  { name: "Quickened Toll", text: "Cuts channel and cast time by 12%." },
  { name: "Iron Bulwark", text: "Absorb wards gain 25% extra capacity." },
];

const CHOICE_B = [
  { name: "Wide Arc", text: "Cleaves nearby enemies for 35% of hit damage." },
  { name: "Lingering Ash", text: "Damage over time effects last 4 seconds longer." },
  { name: "Siphon Seam", text: "Restores 3% health when a target falls." },
];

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

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cap(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}

function pickName(rng, used) {
  for (let attempt = 0; attempt < 24; attempt++) {
    const p = PREFIXES[Math.floor(rng() * PREFIXES.length)];
    const n = NOUNS[Math.floor(rng() * NOUNS.length)];
    const name = `${p} ${n}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  return `Circuit Node ${used.size + 1}`;
}

export function generateTalentTree(seed = 42, options = {}) {
  const rng = makeRng(hashSeed(seed));
  const tiers = Math.max(2, Math.round(options.tiers ?? 6));
  const cols = Math.max(3, Math.round(options.cols ?? 5));
  const schoolPool = [...SCHOOLS];
  for (let i = schoolPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [schoolPool[i], schoolPool[j]] = [schoolPool[j], schoolPool[i]];
  }
  const colSchools = Array.from({ length: cols }, (_, c) => schoolPool[c % schoolPool.length]);
  const usedNames = new Set();
  const nodes = [];
  const tierNodes = [];

  for (let t = 0; t < tiers; t++) {
    const row = [];
    const targetCount = t === 0 ? Math.min(cols, 3) : t === tiers - 1 ? Math.max(1, Math.min(cols, 3)) : Math.min(cols, Math.max(2, Math.round(cols * (0.62 + rng() * 0.36))));
    const chosenCols = [];
    const pool = Array.from({ length: cols }, (_, i) => i);
    while (chosenCols.length < targetCount && pool.length) {
      if (t === 0 && chosenCols.length === 0 && pool.includes(Math.floor(cols / 2))) {
        const mid = Math.floor(cols / 2);
        chosenCols.push(mid);
        pool.splice(pool.indexOf(mid), 1);
      } else {
        const idx = Math.floor(rng() * pool.length);
        chosenCols.push(pool.splice(idx, 1)[0]);
      }
    }
    chosenCols.sort((a, b) => a - b);

    for (const c of chosenCols) {
      const id = `t${t}c${c}`;
      const school = colSchools[c];
      const roll = rng();
      const kind = t === 0 || t === tiers - 1 ? (roll > 0.68 && t > 0 ? "choice" : "single") : roll < 0.44 ? "ranked" : roll < 0.72 ? "choice" : "single";
      const maxRank = kind === "ranked" ? (rng() > 0.5 ? 3 : 2) : 1;
      const pct = 4 + Math.floor(rng() * 5) * 2;
      const sec = (0.5 + Math.floor(rng() * 4) * 0.5).toFixed(1).replace(/\.0$/, "");
      const num = 10 + Math.floor(rng() * 4) * 5;
      const rawEffect = EFFECTS[Math.floor(rng() * EFFECTS.length)];
      const text = rawEffect.replace("{school}", school).replace("{pct}", String(pct)).replace("{sec}", sec).replace("{num}", String(num));
      const choiceIdx = Math.floor(rng() * CHOICE_A.length);
      const node = {
        id,
        name: pickName(rng, usedNames),
        tier: t,
        col: c,
        school,
        icon: Math.floor(rng() * 900) + 100 + t * 17 + c * 31,
        kind,
        maxRank,
        text,
        requires: [],
        choices: kind === "choice" ? [CHOICE_A[choiceIdx], CHOICE_B[choiceIdx]] : null,
      };
      row.push(node);
      nodes.push(node);
    }
    tierNodes.push(row);
  }

  for (let t = 1; t < tiers; t++) {
    const prev = tierNodes[t - 1];
    const curr = tierNodes[t];
    for (const node of curr) {
      const sorted = [...prev].sort((a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col));
      node.requires.push(sorted[0].id);
      if (sorted.length > 1 && Math.abs(sorted[1].col - node.col) <= 2 && rng() > 0.62) {
        node.requires.push(sorted[1].id);
      }
    }
    for (const parent of prev) {
      const hasChild = curr.some((ch) => ch.requires.includes(parent.id));
      if (!hasChild && curr.length) {
        const nearest = [...curr].sort((a, b) => Math.abs(a.col - parent.col) - Math.abs(b.col - parent.col))[0];
        if (!nearest.requires.includes(parent.id)) nearest.requires.push(parent.id);
      }
    }
  }

  const tierReq = Array.from({ length: tiers }, (_, t) => {
    if (t === 0) return 0;
    return Math.min(nodes.length * 2, t * 2 + Math.max(0, t - 2));
  });

  const totalPoints = Math.round(options.totalPoints ?? Math.min(nodes.reduce((sum, n) => sum + n.maxRank, 0) - 2, Math.max(10, tiers * 2 + 4)));

  return {
    seed,
    title: options.title ?? `Tree ${seed}`,
    tiers,
    cols,
    tierReq,
    totalPoints: Math.max(1, totalPoints),
    nodes,
  };
}

function nodeMapOf(tree) {
  const map = new Map();
  for (const n of tree.nodes) map.set(n.id, n);
  return map;
}

function totalSpent(ranks) {
  let sum = 0;
  for (const v of Object.values(ranks)) sum += v || 0;
  return sum;
}

function spentBelowTier(tree, ranks, tier) {
  let sum = 0;
  for (const n of tree.nodes) {
    if (n.tier < tier) sum += ranks[n.id] || 0;
  }
  return sum;
}

export function computeTalentPath(tree, nodeId) {
  const map = nodeMapOf(tree);
  const visited = new Set();
  const stack = [nodeId];
  while (stack.length) {
    const id = stack.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    const node = map.get(id);
    if (!node) continue;
    for (const req of node.requires) stack.push(req);
  }
  return [...visited];
}

export function computeSpendPlan(tree, ranks, nodeId) {
  const map = nodeMapOf(tree);
  const target = map.get(nodeId);
  const left = Math.max(0, tree.totalPoints - totalSpent(ranks));
  if (!target) {
    return { steps: [], nodeIds: [], linkKeys: [], cost: 0, left, affordable: false, feasible: false, addedRanks: {}, reason: "Unknown talent" };
  }
  const curRank = ranks[nodeId] || 0;
  if (curRank >= target.maxRank) {
    return { steps: [], nodeIds: [], linkKeys: [], cost: 0, left, affordable: false, feasible: false, addedRanks: {}, reason: "Learned" };
  }
  if (curRank > 0) {
    const ok = left >= 1;
    return {
      steps: [nodeId],
      nodeIds: [nodeId],
      linkKeys: [],
      cost: 1,
      left,
      affordable: ok,
      feasible: true,
      addedRanks: { [nodeId]: 1 },
      reason: ok ? null : `Needs 1, you have ${left}`,
    };
  }

  const memo = new Map();
  const visiting = new Set();
  function bestChain(id) {
    if (memo.has(id)) return memo.get(id);
    if (visiting.has(id)) return null;
    const node = map.get(id);
    if (!node) return null;
    if ((ranks[id] || 0) > 0) {
      const res = { chain: [], links: [] };
      memo.set(id, res);
      return res;
    }
    visiting.add(id);
    let res;
    if (node.requires.length === 0) {
      res = { chain: [id], links: [] };
    } else {
      const learnedParent = node.requires.find((pid) => (ranks[pid] || 0) > 0);
      if (learnedParent) {
        res = { chain: [id], links: [`${learnedParent}->${id}`] };
      } else {
        let best = null;
        let bestDist = Infinity;
        for (const pid of node.requires) {
          const parent = map.get(pid);
          if (!parent) continue;
          const sub = bestChain(pid);
          if (!sub) continue;
          const dist = Math.abs(parent.col - node.col);
          if (!best || sub.chain.length < best.sub.chain.length || (sub.chain.length === best.sub.chain.length && dist < bestDist)) {
            best = { pid, sub };
            bestDist = dist;
          }
        }
        res = best
          ? { chain: [...best.sub.chain, id], links: [...best.sub.links, `${best.pid}->${id}`] }
          : { chain: [id], links: [] };
      }
    }
    visiting.delete(id);
    memo.set(id, res);
    return res;
  }

  const { chain, links } = bestChain(nodeId) ?? { chain: [nodeId], links: [] };
  const chainSet = new Set(chain);
  const linkKeys = new Set(links);
  const simRanks = { ...ranks };
  const unlimitedTree = { ...tree, totalPoints: 9999 };
  const steps = [];
  let feasible = true;

  for (const stepId of chain) {
    const stepNode = map.get(stepId);
    if (!stepNode) continue;
    const reqPts = tree.tierReq[stepNode.tier] || 0;
    let guard = 0;
    while (spentBelowTier(tree, simRanks, stepNode.tier) < reqPts && guard < 120) {
      guard++;
      const candidates = tree.nodes.filter((n) => {
        if (n.tier >= stepNode.tier) return false;
        if ((simRanks[n.id] || 0) >= n.maxRank) return false;
        return canSpendTalent(unlimitedTree, simRanks, n.id).ok;
      });
      if (!candidates.length) {
        feasible = false;
        break;
      }
      candidates.sort((a, b) => {
        const aIn = chainSet.has(a.id) ? 0 : 1;
        const bIn = chainSet.has(b.id) ? 0 : 1;
        if (aIn !== bIn) return aIn - bIn;
        const aLearned = (simRanks[a.id] || 0) > 0 ? 0 : 1;
        const bLearned = (simRanks[b.id] || 0) > 0 ? 0 : 1;
        if (aLearned !== bLearned) return aLearned - bLearned;
        const aDist = Math.abs(a.col - target.col) + Math.abs(a.tier - (stepNode.tier - 1)) * 0.5;
        const bDist = Math.abs(b.col - target.col) + Math.abs(b.tier - (stepNode.tier - 1)) * 0.5;
        return aDist - bDist;
      });
      const pick = candidates[0];
      const wasZero = (simRanks[pick.id] || 0) === 0;
      if (wasZero && pick.requires.length > 0) {
        const lp = pick.requires.find((pid) => (simRanks[pid] || 0) > 0);
        if (lp) linkKeys.add(`${lp}->${pick.id}`);
      }
      simRanks[pick.id] = (simRanks[pick.id] || 0) + 1;
      steps.push(pick.id);
    }
    if (!feasible) break;
    if ((simRanks[stepId] || 0) < stepNode.maxRank) {
      simRanks[stepId] = (simRanks[stepId] || 0) + 1;
      steps.push(stepId);
    }
  }

  const addedRanks = {};
  for (const id of steps) addedRanks[id] = (addedRanks[id] || 0) + 1;
  const nodeIds = Object.keys(addedRanks);
  const cost = steps.length;
  const affordable = feasible && cost > 0 && cost <= left;
  const reason = !feasible
    ? "Cannot reach tier requirements"
    : !affordable
      ? `Needs ${cost}, you have ${left}`
      : null;

  return {
    steps,
    nodeIds,
    linkKeys: [...linkKeys],
    cost,
    left,
    affordable,
    feasible,
    addedRanks,
    reason,
  };
}

export function canSpendTalent(tree, ranks, nodeId) {
  const map = nodeMapOf(tree);
  const node = map.get(nodeId);
  if (!node) return { ok: false, reason: "Unknown talent" };
  const current = ranks[nodeId] || 0;
  if (current >= node.maxRank) return { ok: false, reason: "Already at maximum rank" };
  const remaining = tree.totalPoints - totalSpent(ranks);
  if (remaining <= 0) return { ok: false, reason: "No points left to spend" };
  const reqPts = tree.tierReq[node.tier] || 0;
  const below = spentBelowTier(tree, ranks, node.tier);
  if (below < reqPts) {
    const need = reqPts - below;
    return { ok: false, reason: `Needs ${need} more ${need === 1 ? "point" : "points"} in earlier tiers` };
  }
  if (node.requires.length > 0 && !node.requires.some((pid) => (ranks[pid] || 0) > 0)) {
    const names = node.requires.map((pid) => map.get(pid)?.name || pid).join(" or ");
    return { ok: false, reason: `Requires ${names}` };
  }
  return { ok: true, reason: null };
}

export function canRefundTalent(tree, ranks, nodeId) {
  const map = nodeMapOf(tree);
  const node = map.get(nodeId);
  if (!node) return { ok: false, reason: "Unknown talent" };
  const current = ranks[nodeId] || 0;
  if (current <= 0) return { ok: false, reason: "No points spent here" };
  const next = { ...ranks, [nodeId]: current - 1 };
  if (current === 1) {
    for (const other of tree.nodes) {
      if ((next[other.id] || 0) <= 0 || !other.requires.includes(nodeId)) continue;
      if (!other.requires.some((pid) => (next[pid] || 0) > 0)) {
        return { ok: false, reason: `Required by ${other.name}` };
      }
    }
  }
  for (const other of tree.nodes) {
    if ((next[other.id] || 0) <= 0) continue;
    const reqPts = tree.tierReq[other.tier] || 0;
    if (spentBelowTier(tree, next, other.tier) < reqPts) {
      return { ok: false, reason: `Tier ${other.tier + 1} needs ${reqPts} points above it` };
    }
  }
  return { ok: true, reason: null };
}

function buildLoadout(tree, strategy, budget = tree.totalPoints) {
  const ranks = {};
  const choices = {};
  let left = Math.max(0, Math.min(tree.totalPoints, budget));
  const mid = (tree.cols - 1) / 2;
  const order = [...tree.nodes].sort((a, b) => {
    const sideA = strategy === "left" ? a.col : strategy === "right" ? tree.cols - 1 - a.col : Math.abs(a.col - mid);
    const sideB = strategy === "left" ? b.col : strategy === "right" ? tree.cols - 1 - b.col : Math.abs(b.col - mid);
    if (sideA !== sideB) return sideA - sideB;
    return a.tier - b.tier;
  });
  let guard = 0;
  while (left > 0 && guard < 1200) {
    guard++;
    let spentAny = false;
    for (const n of order) {
      if (left <= 0) break;
      const cur = ranks[n.id] || 0;
      if (cur >= n.maxRank) continue;
      if (!canSpendTalent(tree, ranks, n.id).ok) continue;
      ranks[n.id] = cur + 1;
      if (n.kind === "choice") choices[n.id] = strategy === "right" ? 1 : 0;
      left--;
      spentAny = true;
      break;
    }
    if (!spentAny) break;
  }
  return { ranks, choices };
}

function routePath(x1, y1, x2, y2) {
  if (Math.abs(x1 - x2) < 2) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const midY = Math.round(y1 + (y2 - y1) * 0.5);
  return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
}

function ensureGlow(el) {
  let glow = el.querySelector(":scope > .sd-glow");
  if (!glow) {
    glow = document.createElement("span");
    glow.className = "sd-glow";
    glow.setAttribute("aria-hidden", "true");
    el.append(glow);
  }
  return glow;
}

function popNode(el) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  for (const a of el.getAnimations()) if (a.id === "sd-game-talent-pop") a.cancel();
  const anim = el.animate(
    [
      { transform: "translate(-50%, -50%) scale(1)" },
      { transform: "translate(-50%, -50%) scale(1.18)", offset: 0.42 },
      { transform: "translate(-50%, -50%) scale(1)" },
    ],
    { duration: 260, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
  anim.id = "sd-game-talent-pop";
}

function ringNode(el) {
  if (!el || reducedMotion() || typeof el.animate !== "function") return;
  for (const a of el.getAnimations()) if (a.id === "sd-game-talent-ring") a.cancel();
  const anim = el.animate(
    [
      { outline: "2px solid var(--sd-accent)", outlineOffset: "0px" },
      { outline: "2px solid transparent", outlineOffset: "10px" },
    ],
    { duration: 420, easing: "ease-out" },
  );
  anim.id = "sd-game-talent-ring";
}

function animateSurge(surgeEl, reverse = false) {
  if (!surgeEl || reducedMotion() || typeof surgeEl.animate !== "function") return;
  for (const a of surgeEl.getAnimations()) if (a.id === "sd-game-surge") a.cancel();
  const frames = reverse
    ? [
        { strokeDashoffset: -1.0, opacity: 0 },
        { strokeDashoffset: -0.78, opacity: 1, offset: 0.14 },
        { strokeDashoffset: 0.02, opacity: 1, offset: 0.85 },
        { strokeDashoffset: 0.14, opacity: 0 },
      ]
    : [
        { strokeDashoffset: 0.14, opacity: 0 },
        { strokeDashoffset: 0.02, opacity: 1, offset: 0.14 },
        { strokeDashoffset: -0.78, opacity: 1, offset: 0.85 },
        { strokeDashoffset: -1.0, opacity: 0 },
      ];
  const anim = surgeEl.animate(frames, { duration: 480, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  anim.id = "sd-game-surge";
}

function hideTalentTip() {
  hideTip();
}

export function mountTalents(host, tree, options = {}) {
  if (!host || !tree) return null;
  const map = nodeMapOf(tree);
  const childrenByParent = new Map();
  for (const n of tree.nodes) childrenByParent.set(n.id, []);
  for (const n of tree.nodes) {
    for (const pid of n.requires) {
      if (childrenByParent.has(pid)) childrenByParent.get(pid).push(n.id);
    }
  }

  const defaultLoadouts = options.loadouts ?? {
    ashbreaker: { label: "Ashbreaker", ...buildLoadout(tree, "left", Math.max(1, tree.totalPoints - Math.min(6, Math.floor(tree.totalPoints * 0.3)))) },
    frostward: { label: "Frostward", ...buildLoadout(tree, "right", Math.max(1, tree.totalPoints - Math.min(4, Math.floor(tree.totalPoints * 0.2)))) },
  };
  const loadoutKeys = Object.keys(defaultLoadouts);

  let ranks = { ...(options.initialRanks ?? defaultLoadouts[loadoutKeys[0]]?.ranks ?? {}) };
  let choices = { ...(options.initialChoices ?? defaultLoadouts[loadoutKeys[0]]?.choices ?? {}) };
  let activeLoadout = options.initialLoadout ?? loadoutKeys[0] ?? null;
  let query = "";
  let focusedId = tree.nodes[0]?.id ?? null;
  let previewNodeId = null;
  let seqTimers = [];
  let seqRanks = null;
  let lastStatusText = "Arrows move · Enter learns path · Shift+Enter refunds";
  let lastStatusTone = null;

  const stepX = options.compact ? 52 : 84;
  const stepY = options.compact ? 66 : 86;
  const railW = options.compact ? 44 : 58;
  const padX = options.compact ? 26 : 28;
  const padY = options.compact ? 30 : 36;
  const padRight = options.compact ? 28 : padX;
  const width = railW + padX + padRight + (tree.cols - 1) * stepX;
  const height = padY * 2 + (tree.tiers - 1) * stepY;

  const posOf = (n) => ({
    x: railW + padX + n.col * stepX,
    y: padY + n.tier * stepY,
  });

  host.replaceChildren();
  host.classList.add("sd-game-talents");
  if (options.compact) host.dataset.compact = "";
  else delete host.dataset.compact;

  const head = document.createElement("div");
  head.className = "sd-game-talents-head";

  const ptsWrap = document.createElement("div");
  ptsWrap.className = "sd-game-talents-points";
  const ptsVal = document.createElement("span");
  ptsVal.className = "sd-game-talents-points-val";
  const ptsLabel = document.createElement("span");
  ptsLabel.className = "sd-game-talents-points-label";
  ptsLabel.textContent = "points left";
  ptsWrap.append(ptsVal, ptsLabel);

  const controls = document.createElement("div");
  controls.className = "sd-game-talents-controls";

  let loadoutSeg = null;
  const loadoutBtns = new Map();
  if (loadoutKeys.length > 0 && options.showControls !== false) {
    loadoutSeg = document.createElement("div");
    loadoutSeg.className = "sd-seg";
    loadoutSeg.setAttribute("role", "group");
    loadoutSeg.setAttribute("aria-label", "Talent loadouts");
    for (const key of loadoutKeys) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = defaultLoadouts[key].label ?? cap(key);
      btn.setAttribute("aria-pressed", String(key === activeLoadout));
      btn.addEventListener("click", () => setLoadout(key));
      loadoutSeg.append(btn);
      loadoutBtns.set(key, btn);
    }
    controls.append(loadoutSeg);
  }

  let searchInput = null;
  if (options.showSearch !== false) {
    searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "sd-game-talents-search";
    searchInput.placeholder = "Search talents";
    searchInput.setAttribute("aria-label", `Search ${tree.title} talents`);
    searchInput.addEventListener("input", () => search(searchInput.value));
    controls.append(searchInput);
  }

  let resetBtn = null;
  if (options.showControls !== false) {
    resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "sd-btn sd-btn-sm";
    resetBtn.textContent = "Reset";
    resetBtn.addEventListener("click", () => reset());
    controls.append(resetBtn);
  }

  head.append(ptsWrap, controls);

  const scroll = document.createElement("div");
  scroll.className = "sd-game-talents-scroll";
  const stage = document.createElement("div");
  stage.className = "sd-game-talents-stage";
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-label", `${tree.title} talent tree`);

  const tiersLayer = document.createElement("div");
  tiersLayer.className = "sd-game-talents-tiers";
  const tierEls = [];
  for (let t = 0; t < tree.tiers; t++) {
    const row = document.createElement("div");
    row.className = "sd-game-talent-tier";
    row.style.top = `${padY + t * stepY}px`;
    const req = document.createElement("span");
    req.className = "sd-game-talent-tier-req";
    req.textContent = `${tree.tierReq[t]} pts`;
    const rule = document.createElement("span");
    rule.className = "sd-game-talent-tier-rule";
    row.append(req, rule);
    tiersLayer.append(row);
    tierEls.push(row);
  }

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.classList.add("sd-game-talents-links");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("aria-hidden", "true");

  const links = [];
  for (const node of tree.nodes) {
    const to = posOf(node);
    for (const pid of node.requires) {
      const parent = map.get(pid);
      if (!parent) continue;
      const from = posOf(parent);
      const d = routePath(from.x, from.y, to.x, to.y);
      const g = document.createElementNS(SVG_NS, "g");
      g.classList.add("sd-game-talent-link-group");
      g.setAttribute("data-school", node.school);

      const base = document.createElementNS(SVG_NS, "path");
      base.classList.add("sd-game-talent-link-base");
      base.setAttribute("d", d);

      const lit = document.createElementNS(SVG_NS, "path");
      lit.classList.add("sd-game-talent-link-lit");
      lit.setAttribute("d", d);
      lit.setAttribute("pathLength", "1");

      const preview = document.createElementNS(SVG_NS, "path");
      preview.classList.add("sd-game-talent-link-preview");
      preview.setAttribute("d", d);

      const surge = document.createElementNS(SVG_NS, "path");
      surge.classList.add("sd-game-talent-link-surge");
      surge.setAttribute("d", d);
      surge.setAttribute("pathLength", "1");

      g.append(base, lit, preview, surge);
      svg.append(g);
      links.push({ from: pid, to: node.id, key: `${pid}->${node.id}`, group: g, lit, preview, surge, prevState: "" });
    }
  }

  const nodesLayer = document.createElement("div");
  nodesLayer.className = "sd-game-talents-nodes";
  const nodeEls = new Map();
  const rankEls = new Map();

  for (const node of tree.nodes) {
    const pos = posOf(node);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sd-game-talent-node";
    btn.dataset.nodeId = node.id;
    btn.dataset.school = node.school;
    btn.dataset.kind = node.kind;
    btn.style.left = `${pos.x}px`;
    btn.style.top = `${pos.y}px`;
    btn.innerHTML = gameIcon(node.icon, node.school);

    const rankBadge = document.createElement("span");
    rankBadge.className = "sd-game-talent-rank";
    rankBadge.setAttribute("aria-hidden", "true");
    rankEls.set(node.id, rankBadge);

    if (node.maxRank > 1) {
      const fill = document.createElement("span");
      fill.className = "sd-game-talent-rank-fill";
      fill.setAttribute("aria-hidden", "true");
      btn.append(fill);
    }
    btn.append(rankBadge);
    ensureGlow(btn);

    btn.addEventListener("click", (event) => {
      focusedId = node.id;
      if (event.shiftKey) refundNode(node.id);
      else spendNode(node.id);
    });
    btn.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      focusedId = node.id;
      refundNode(node.id);
    });
    btn.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      setPreview(node.id);
      showTalentTip(node, btn, "hover");
    });
    btn.addEventListener("pointerleave", () => {
      setPreview(null);
      hideTip(btn);
    });
    btn.addEventListener("focus", () => {
      focusedId = node.id;
      syncRoving();
      setPreview(node.id);
      if (btn.matches(":focus-visible")) showTalentTip(node, btn, "focus");
    });
    btn.addEventListener("blur", () => {
      setPreview(null);
      hideTip(btn);
    });

    nodesLayer.append(btn);
    nodeEls.set(node.id, btn);
  }

  stage.append(tiersLayer, svg, nodesLayer);
  scroll.append(stage);

  const foot = document.createElement("div");
  foot.className = "sd-game-talents-foot";
  const infoEl = document.createElement("div");
  infoEl.className = "sd-game-talents-info";
  const statusEl = document.createElement("span");
  statusEl.className = "sd-game-talents-status";
  statusEl.setAttribute("role", "status");
  statusEl.textContent = lastStatusText;
  const costEl = document.createElement("span");
  costEl.className = "sd-game-talents-cost";
  costEl.hidden = true;
  infoEl.append(statusEl, costEl);
  const hintEl = document.createElement("span");
  hintEl.className = "sd-game-talents-hint";
  hintEl.textContent = "Right-click also refunds";
  foot.append(infoEl, hintEl);

  host.append(head, scroll, foot);

  function setStatus(text, tone = null) {
    lastStatusText = text;
    lastStatusTone = tone;
    if (previewNodeId) return;
    statusEl.textContent = text;
    if (tone) statusEl.dataset.tone = tone;
    else delete statusEl.dataset.tone;
    costEl.hidden = true;
    delete costEl.dataset.tone;
  }

  function clearPreviewMarks() {
    for (const el of nodeEls.values()) delete el.dataset.preview;
    for (const link of links) delete link.group.dataset.preview;
  }

  function cancelSequence() {
    if (!seqTimers.length && !seqRanks) return;
    for (const id of seqTimers) clearTimeout(id);
    seqTimers = [];
    seqRanks = null;
  }

  function syncRoving() {
    for (const [id, el] of nodeEls) el.tabIndex = id === focusedId ? 0 : -1;
  }

  function setPreview(nodeId) {
    previewNodeId = nodeId || null;
    clearPreviewMarks();
    if (!nodeId) {
      statusEl.textContent = lastStatusText;
      if (lastStatusTone) statusEl.dataset.tone = lastStatusTone;
      else delete statusEl.dataset.tone;
      costEl.hidden = true;
      delete costEl.dataset.tone;
      return;
    }
    const node = map.get(nodeId);
    if (!node) return;
    const plan = computeSpendPlan(tree, ranks, nodeId);
    const curRank = ranks[nodeId] || 0;
    const mode = plan.affordable ? "path" : "short";
    if (curRank < node.maxRank) {
      for (const id of plan.nodeIds) {
        const el = nodeEls.get(id);
        if (el) el.dataset.preview = mode;
      }
      const linkSet = new Set(plan.linkKeys);
      for (const link of links) {
        if (linkSet.has(link.key)) link.group.dataset.preview = mode;
      }
    }
    statusEl.textContent = node.name;
    delete statusEl.dataset.tone;
    costEl.hidden = false;
    if (curRank >= node.maxRank) {
      costEl.textContent = "Learned";
      delete costEl.dataset.tone;
    } else if (plan.affordable) {
      const unit = plan.left === 1 ? "point" : "points";
      costEl.textContent = `${plan.cost} of ${plan.left} ${unit}`;
      costEl.dataset.tone = "accent";
    } else {
      costEl.textContent = plan.reason ?? `Needs ${plan.cost}, you have ${plan.left}`;
      costEl.dataset.tone = "warning";
    }
  }

  function showTalentTip(node, btn, mode = "hover", force = false) {
    const headRow = document.createElement("div");
    headRow.className = "sd-game-char-tip-head";
    const title = document.createElement("span");
    title.className = "sd-game-char-tip-title";
    title.textContent = node.name;
    const tag = document.createElement("span");
    tag.className = "sd-game-char-tip-tag";
    tag.textContent = `${cap(node.school)} · ${ranks[node.id] || 0}/${node.maxRank}`;
    headRow.append(title, tag);

    const meta = document.createElement("div");
    meta.className = "sd-game-char-tip-meta";
    const kindLabel = document.createElement("span");
    kindLabel.textContent = node.kind === "choice" ? "Choice talent" : node.kind === "ranked" ? `Ranked (${node.maxRank})` : "Single talent";
    const tierLabel = document.createElement("span");
    tierLabel.textContent = `Tier ${node.tier + 1}`;
    meta.append(kindLabel, tierLabel);

    const body = document.createElement("p");
    body.className = "sd-game-char-tip-body";
    body.textContent = node.text;
    const content = [headRow, meta, body];

    if (node.kind === "choice" && node.choices) {
      const box = document.createElement("div");
      box.className = "sd-game-char-tip-choices";
      const chosen = choices[node.id] ?? 0;
      node.choices.forEach((opt, idx) => {
        const item = document.createElement("div");
        item.className = "sd-game-char-tip-choice";
        if ((ranks[node.id] || 0) > 0 && idx === chosen) item.dataset.selected = "";
        const name = document.createElement("strong");
        name.textContent = opt.name;
        const desc = document.createElement("span");
        desc.textContent = opt.text;
        item.append(name, desc);
        box.append(item);
      });
      content.push(box);
    }

    const spendCheck = canSpendTalent(tree, ranks, node.id);
    if ((ranks[node.id] || 0) < node.maxRank) {
      const plan = computeSpendPlan(tree, ranks, node.id);
      if (plan.cost > 0) {
        const line = document.createElement("p");
        line.className = "sd-game-char-tip-lock";
        line.dataset.tone = plan.affordable ? "accent" : "warning";
        if (plan.affordable) {
          const added = plan.addedRanks[node.id] || 0;
          const extra = plan.cost - added;
          line.textContent = extra > 0
            ? `Path cost: ${plan.cost} of ${plan.left} points`
            : `Cost: ${plan.cost} of ${plan.left} points`;
        } else {
          line.textContent = plan.reason ?? `Needs ${plan.cost}, you have ${plan.left}`;
        }
        content.push(line);
      } else if (!spendCheck.ok) {
        const lock = document.createElement("p");
        lock.className = "sd-game-char-tip-lock";
        lock.textContent = `Locked: ${spendCheck.reason}`;
        content.push(lock);
      }
    } else if ((ranks[node.id] || 0) > 0) {
      const refundCheck = canRefundTalent(tree, ranks, node.id);
      if (!refundCheck.ok) {
        const lock = document.createElement("p");
        lock.className = "sd-game-char-tip-lock";
        lock.textContent = `Keep: ${refundCheck.reason}`;
        content.push(lock);
      }
    }

    showTip(btn, content, {
      id: "sd-game-talent-tip",
      className: "sd-game-char-tip",
      attrs: { "data-school": node.school },
      side: "top",
      align: "center",
      offset: 8,
      mode,
      force,
    });
  }

  function updateDom(changedFromId = null, direction = null, notify = true) {
    const viewRanks = seqRanks ?? ranks;
    const spent = totalSpent(viewRanks);
    const left = Math.max(0, tree.totalPoints - spent);
    ptsVal.textContent = String(left);

    for (let t = 0; t < tree.tiers; t++) {
      const ok = spentBelowTier(tree, viewRanks, t) >= tree.tierReq[t];
      if (ok) tierEls[t].dataset.unlocked = "";
      else delete tierEls[t].dataset.unlocked;
    }

    const q = query.trim().toLowerCase();
    let matches = 0;
    for (const node of tree.nodes) {
      const el = nodeEls.get(node.id);
      const r = viewRanks[node.id] || 0;
      const spend = canSpendTalent(tree, viewRanks, node.id);
      const state = r >= node.maxRank ? "maxed" : r > 0 ? "partial" : spend.ok ? "available" : "locked";
      el.dataset.state = state;
      if (node.maxRank > 1) el.style.setProperty("--_rank-fill", (r / node.maxRank).toFixed(3));
      const badge = rankEls.get(node.id);
      if (badge) badge.textContent = node.maxRank > 1 ? `${r}/${node.maxRank}` : "";

      const hit = !q || node.name.toLowerCase().includes(q) || node.school.toLowerCase().includes(q) || node.text.toLowerCase().includes(q) || (node.choices?.some((c) => c.name.toLowerCase().includes(q) || c.text.toLowerCase().includes(q)) ?? false);
      if (q && hit) {
        matches++;
        el.dataset.match = "";
        delete el.dataset.dim;
      } else if (q) {
        delete el.dataset.match;
        el.dataset.dim = "";
      } else {
        delete el.dataset.match;
        delete el.dataset.dim;
      }

      const rankNote = node.maxRank > 1 ? `, ${r}/${node.maxRank}` : "";
      const plan = r < node.maxRank ? computeSpendPlan(tree, ranks, node.id) : null;
      const reason = r >= node.maxRank
        ? `${rankNote}, learned`
        : plan?.affordable
          ? `${rankNote}, ${plan.cost} of ${plan.left} points`
          : `${rankNote}, ${plan?.reason ?? spend.reason}`;
      const choiceText = node.kind === "choice" && node.choices && r > 0 ? `, chosen ${node.choices[choices[node.id] ?? 0].name}` : "";
      el.setAttribute("aria-label", `${node.name}, ${cap(node.school)}, tier ${node.tier + 1}${choiceText}${reason}`);
    }

    for (const link of links) {
      const fromR = viewRanks[link.from] || 0;
      const toR = viewRanks[link.to] || 0;
      const toNode = map.get(link.to);
      const tierOk = spentBelowTier(tree, viewRanks, toNode.tier) >= tree.tierReq[toNode.tier];
      const nextState = fromR > 0 && toR > 0 ? "lit" : fromR > 0 && tierOk ? "available" : "off";
      link.group.dataset.state = nextState;

      if (q) {
        const bothMatch = nodeEls.get(link.from)?.hasAttribute("data-match") && nodeEls.get(link.to)?.hasAttribute("data-match");
        if (bothMatch) delete link.group.dataset.dim;
        else link.group.dataset.dim = "";
      } else {
        delete link.group.dataset.dim;
      }

      if (nextState === "lit" && link.prevState !== "lit") {
        animateSurge(link.surge, false);
      } else if (direction === "refund" && (link.from === changedFromId || link.to === changedFromId) && link.prevState === "lit" && nextState !== "lit") {
        animateSurge(link.surge, true);
      }
      link.prevState = nextState;
    }

    for (const [key, btn] of loadoutBtns) {
      btn.setAttribute("aria-pressed", String(key === activeLoadout));
    }

    if (q) setStatus(`${matches} ${matches === 1 ? "talent" : "talents"} match "${query.trim()}"`);
    syncRoving();
    if (notify) {
      options.onChange?.({ ranks: { ...ranks }, choices: { ...choices }, left: Math.max(0, tree.totalPoints - totalSpent(ranks)), loadout: activeLoadout });
    }
  }

  function spendNode(nodeId) {
    const node = map.get(nodeId);
    if (!node) return false;
    cancelSequence();
    const curRank = ranks[nodeId] || 0;
    if (curRank >= node.maxRank) {
      if (node.kind === "choice" && node.choices) {
        choices[nodeId] = ((choices[nodeId] ?? 0) + 1) % node.choices.length;
        const el = nodeEls.get(nodeId);
        popNode(el);
        flashGlow(el);
        updateDom(nodeId, "spend");
        if (getTipOwner() === el) showTalentTip(node, el, "hover", true);
        setStatus(`${node.name}: switched to ${node.choices[choices[nodeId]].name}`);
        return true;
      }
      setStatus(`${node.name} is already learned`);
      return false;
    }

    const plan = computeSpendPlan(tree, ranks, nodeId);
    if (!plan.affordable || !plan.steps.length) {
      const reason = plan.reason ?? `Needs ${plan.cost}, you have ${plan.left}`;
      previewNodeId = null;
      clearPreviewMarks();
      setStatus(`${node.name}: ${reason}`, "warning");
      return false;
    }

    const visualSnapshot = { ...ranks };
    for (const stepId of plan.steps) {
      const stepNode = map.get(stepId);
      ranks[stepId] = (ranks[stepId] || 0) + 1;
      if (stepNode?.kind === "choice" && choices[stepId] === undefined) choices[stepId] = 0;
    }
    activeLoadout = null;
    previewNodeId = null;
    clearPreviewMarks();

    const realLeft = Math.max(0, tree.totalPoints - totalSpent(ranks));
    const doneMessage = plan.steps.length === 1
      ? `Spent point on ${node.name} (${ranks[nodeId]}/${node.maxRank})`
      : `Learned ${node.name} (${plan.steps.length} points spent, ${realLeft} left)`;

    if (reducedMotion() || plan.steps.length === 1) {
      const el = nodeEls.get(nodeId);
      updateDom(nodeId, "spend", true);
      if (el) {
        ringNode(el);
        popNode(el);
        flashGlow(el);
      }
      for (const link of links) {
        if (link.from === nodeId && (ranks[link.to] || 0) === 0 && link.group.dataset.state === "available") {
          animateSurge(link.surge, false);
        }
      }
      if (el && getTipOwner() === el) showTalentTip(node, el, "hover", true);
      setStatus(doneMessage);
      return true;
    }

    hideTalentTip();
    seqRanks = visualSnapshot;
    updateDom(null, null, false);
    options.onChange?.({ ranks: { ...ranks }, choices: { ...choices }, left: realLeft, loadout: activeLoadout });
    setStatus(`Learning ${node.name}…`);

    plan.steps.forEach((stepId, idx) => {
      const timerId = setTimeout(() => {
        if (!seqRanks) return;
        seqRanks[stepId] = (seqRanks[stepId] || 0) + 1;
        const isLast = idx === plan.steps.length - 1;
        if (isLast) {
          seqRanks = null;
          seqTimers = [];
        }
        updateDom(stepId, "spend", false);
        const stepEl = nodeEls.get(stepId);
        if (stepEl) {
          ringNode(stepEl);
          popNode(stepEl);
          flashGlow(stepEl);
        }
        if (isLast) {
          for (const link of links) {
            if (link.from === nodeId && (ranks[link.to] || 0) === 0 && link.group.dataset.state === "available") {
              animateSurge(link.surge, false);
            }
          }
          if (stepEl && getTipOwner() === stepEl) showTalentTip(node, stepEl, "hover", true);
          setStatus(doneMessage);
        }
      }, idx * 170);
      seqTimers.push(timerId);
    });
    return true;
  }

  function refundNode(nodeId) {
    const node = map.get(nodeId);
    if (!node) return false;
    cancelSequence();
    const check = canRefundTalent(tree, ranks, nodeId);
    if (!check.ok) {
      setStatus(`Cannot refund ${node.name}: ${check.reason}`, "warning");
      return false;
    }
    ranks[nodeId] = (ranks[nodeId] || 0) - 1;
    if (ranks[nodeId] <= 0) delete ranks[nodeId];
    activeLoadout = null;
    const el = nodeEls.get(nodeId);
    updateDom(nodeId, "refund");
    if (getTipOwner() === el) showTalentTip(node, el, "hover", true);
    setStatus(`Refunded ${node.name}`);
    return true;
  }

  function moveFocus(dirKey) {
    const current = map.get(focusedId);
    if (!current) return;
    let target = null;
    if (dirKey === "Home" || dirKey === "End") {
      const sameTier = tree.nodes.filter((n) => n.tier === current.tier).sort((a, b) => a.col - b.col);
      target = dirKey === "Home" ? sameTier[0] : sameTier[sameTier.length - 1];
    } else {
      const candidates = tree.nodes.filter((n) => {
        if (n.id === current.id) return false;
        if (dirKey === "ArrowRight") return n.col > current.col;
        if (dirKey === "ArrowLeft") return n.col < current.col;
        if (dirKey === "ArrowDown") return n.tier > current.tier;
        if (dirKey === "ArrowUp") return n.tier < current.tier;
        return false;
      });
      if (candidates.length) {
        candidates.sort((a, b) => {
          const da = Math.abs(a.tier - current.tier) * (dirKey === "ArrowLeft" || dirKey === "ArrowRight" ? 12 : 4) + Math.abs(a.col - current.col) * (dirKey === "ArrowUp" || dirKey === "ArrowDown" ? 6 : 2);
          const db = Math.abs(b.tier - current.tier) * (dirKey === "ArrowLeft" || dirKey === "ArrowRight" ? 12 : 4) + Math.abs(b.col - current.col) * (dirKey === "ArrowUp" || dirKey === "ArrowDown" ? 6 : 2);
          return da - db;
        });
        target = candidates[0];
      }
    }
    if (target) {
      focusedId = target.id;
      syncRoving();
      nodeEls.get(target.id)?.focus({ preventScroll: false });
    }
  }

  function onKeydown(event) {
    const btn = event.target.closest?.(".sd-game-talent-node");
    if (!btn || !stage.contains(btn)) return;
    const nodeId = btn.dataset.nodeId;
    if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      moveFocus(event.key);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (event.shiftKey) refundNode(nodeId);
      else spendNode(nodeId);
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      refundNode(nodeId);
      return;
    }
    if (event.key === "Escape") {
      hideTalentTip();
      setPreview(null);
    }
  }

  stage.addEventListener("keydown", onKeydown);

  function setLoadout(keyOrState) {
    cancelSequence();
    previewNodeId = null;
    clearPreviewMarks();
    if (typeof keyOrState === "string" && defaultLoadouts[keyOrState]) {
      activeLoadout = keyOrState;
      ranks = { ...defaultLoadouts[keyOrState].ranks };
      choices = { ...defaultLoadouts[keyOrState].choices };
      updateDom(null, "loadout");
      setStatus(`Loaded ${defaultLoadouts[keyOrState].label ?? cap(keyOrState)}`);
      return;
    }
    if (keyOrState && typeof keyOrState === "object") {
      activeLoadout = null;
      ranks = { ...(keyOrState.ranks ?? keyOrState) };
      choices = { ...(keyOrState.choices ?? {}) };
      updateDom(null, "loadout");
    }
  }

  function setState(nextState) {
    setLoadout(nextState);
  }

  function reset() {
    cancelSequence();
    previewNodeId = null;
    clearPreviewMarks();
    activeLoadout = null;
    ranks = {};
    choices = {};
    updateDom(null, "refund");
    setStatus("All points refunded");
  }

  function search(text) {
    query = String(text ?? "");
    if (searchInput && searchInput.value !== query) searchInput.value = query;
    updateDom();
  }

  function focusNode(nodeId) {
    if (!nodeEls.has(nodeId)) return;
    focusedId = nodeId;
    syncRoving();
    nodeEls.get(nodeId).focus();
  }

  function previewNode(nodeId) {
    setPreview(nodeId);
  }

  function learnNode(nodeId) {
    return spendNode(nodeId);
  }

  function getState() {
    return {
      ranks: { ...ranks },
      choices: { ...choices },
      left: Math.max(0, tree.totalPoints - totalSpent(ranks)),
      loadout: activeLoadout,
    };
  }

  function destroy() {
    cancelSequence();
    hideTalentTip();
    stage.removeEventListener("keydown", onKeydown);
  }

  updateDom();

  return {
    setState,
    setLoadout,
    reset,
    search,
    focusNode,
    previewNode,
    learnNode,
    getState,
    destroy,
  };
}
