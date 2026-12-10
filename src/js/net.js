/**
 * mountNet(root, { layers: [3, 5, 5, 2] }) draws a layered network into
 * <div class="sd-net" role="img" aria-label="…">: a square for every unit
 * and a line for every weight between two layers, heavier the larger the
 * weight and dashed when it is negative. pass() lights the layers in turn,
 * first to last, to show one run of a value through the weights.
 */
const SVG = "http://www.w3.org/2000/svg";
const COLUMN = 120;
const ROW = 28;
const UNIT = 10;
const PAD = 8;

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function shape(name, attributes) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

function draw({ layers, weights, seed = 1 }) {
  if (!Array.isArray(layers) || layers.length < 2 || layers.some((units) => !Number.isInteger(units) || units < 1)) {
    throw new RangeError("layers must list two or more whole numbers of units");
  }
  const random = seeded(seed);
  const width = (layers.length - 1) * COLUMN + UNIT + PAD * 2;
  const height = (Math.max(...layers) - 1) * ROW + UNIT + PAD * 2;
  const x = (layer) => PAD + UNIT / 2 + layer * COLUMN;
  const y = (layer, unit) => height / 2 + (unit - (layers[layer] - 1) / 2) * ROW;
  const svg = shape("svg", { viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" });

  for (let layer = 1; layer < layers.length; layer++) {
    const group = shape("g", { class: "sd-net-weights", "data-layer": layer });
    for (let from = 0; from < layers[layer - 1]; from++) {
      for (let to = 0; to < layers[layer]; to++) {
        const given = weights?.[layer - 1]?.[from]?.[to];
        const weight = Math.max(-1, Math.min(1, Number.isFinite(given) ? given : random() * 2 - 1));
        const line = shape("line", { x1: x(layer - 1), y1: y(layer - 1, from), x2: x(layer), y2: y(layer, to) });
        line.style.setProperty("--w", Math.abs(weight).toFixed(3));
        if (weight < 0) line.setAttribute("data-sign", "negative");
        group.append(line);
      }
    }
    svg.append(group);
  }
  for (let layer = 0; layer < layers.length; layer++) {
    const group = shape("g", { class: "sd-net-units", "data-layer": layer });
    for (let unit = 0; unit < layers[layer]; unit++) {
      group.append(shape("rect", { x: x(layer) - UNIT / 2, y: y(layer, unit) - UNIT / 2, width: UNIT, height: UNIT }));
    }
    svg.append(group);
  }
  return svg;
}

/**
 * Draw a network into `root`. `layers` is the number of units in each layer.
 * `weights[layer][from][to]`, from -1 to 1, sets the lines; a weight that is
 * missing or not a number comes from `seed`, so the same seed draws the same
 * network. `pass()` resolves when the last layer is lit, or as soon as
 * `clear()`, `set()`, `destroy()` or another `pass()` cuts it short.
 */
export function mountNet(root, options) {
  let current = { ...options };
  let svg = draw(current);
  let timer;
  let settle = null;
  root.prepend(svg);

  const groupsAt = (layer) => svg.querySelectorAll(`g[data-layer="${layer}"]`);
  function clear() {
    clearTimeout(timer);
    settle?.();
    settle = null;
    for (const group of svg.querySelectorAll("g[data-lit]")) group.removeAttribute("data-lit");
  }

  return {
    pass() {
      clear();
      const light = (layer) => groupsAt(layer).forEach((group) => group.setAttribute("data-lit", ""));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        current.layers.forEach((_, layer) => light(layer));
        return Promise.resolve();
      }
      const step = parseFloat(getComputedStyle(root).getPropertyValue("--sd-motion-move")) || 200;
      return new Promise((resolve) => {
        settle = resolve;
        let layer = 0;
        const next = () => {
          light(layer);
          layer += 1;
          if (layer < current.layers.length) timer = setTimeout(next, step);
          else {
            settle = null;
            resolve();
          }
        };
        next();
      });
    },
    clear,
    set(next) {
      clear();
      current = { ...current, ...next };
      const drawn = draw(current);
      svg.replaceWith(drawn);
      svg = drawn;
    },
    destroy() {
      clear();
      svg.remove();
    },
  };
}
