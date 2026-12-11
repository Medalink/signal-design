/**
 * Stream scenes by name: starting soon, in game, be right back and ending,
 * built from the broadcast parts (components/broadcast.css) into a root, so an
 * app can draw a scene without the showcase page.
 *
 *   import { renderScene, sceneSlots, mountStream } from "signal-design/js";
 *   const view = renderScene(root, { scene: "game", fields: { name: "Medalink" }, camera: "hole" });
 *   const stream = mountStream(view.scene);
 *   const { cam } = view.slots();   // where to put the native camera, in 1920x1080 units
 *
 * Field text is user input: it only ever becomes text nodes. `\n` (or a real
 * newline) breaks a line and `*word*` is emphasis; nothing else is markup.
 */
import { initArt } from "./art.js";
import { clock } from "./broadcast.js";
import { initRain } from "./rain.js";

/** Every layer a scene can draw, in the order a layer list is written. */
export const SCENE_LAYERS = ["bg", "title", "latest", "socials", "cam", "goal", "alerts", "credits", "stats"];

/** Every field a scene can take. A scene reads only the ones its table entry lists. */
export const SCENE_FIELDS = ["kicker", "title", "line", "away", "timer", "follow", "sub", "goal", "goallabel", "name", "socials"];

const SOCIALS = "X:@medalink|YT:/medalink|DC:discord.gg/medalink";

/**
 * What each scene draws: its layers, and the default text of each field it
 * reads. `\\n` is the line break of the URL syntax, `socials` is `label:value`
 * pairs joined by `|`, `goal` is `value/max` and `timer` is seconds. `clear`
 * marks a scene drawn over a native game capture, with no background of its own
 * (`bg` there is the capture the host supplies).
 */
export const SCENE_TABLE = {
  start: {
    title: "Starting soon",
    clear: false,
    layers: ["bg", "title", "latest", "socials", "alerts"],
    fields: {
      kicker: "Stream starting",
      title: "Starting\\nsoon",
      timer: "300",
      line: "Tonight: *ranked to Diamond*, then viewer games",
      follow: "nightowl_42",
      sub: "pixelmoth",
      socials: SOCIALS,
    },
  },
  game: {
    title: "In game",
    clear: true,
    layers: ["bg", "latest", "cam", "goal", "alerts"],
    fields: { follow: "nightowl_42", sub: "pixelmoth", goal: "38/50", goallabel: "Sub goal", name: "Medalink" },
  },
  brb: {
    title: "Be right back",
    clear: false,
    layers: ["bg", "title", "latest", "socials", "alerts"],
    fields: {
      kicker: "Grabbing a drink",
      title: "Be right back",
      away: "Away",
      follow: "nightowl_42",
      sub: "pixelmoth",
      socials: SOCIALS,
    },
  },
  end: {
    title: "Ending",
    clear: false,
    layers: ["bg", "title", "credits", "stats"],
    fields: { kicker: "Stream ending", title: "Thanks for\\nhanging out", line: "Raiding *tidepool* next. Stick around." },
  },
};

const CREDITS = [
  ["accent", "Raiders", ["tidepool", "northdial"]],
  ["success", "Subs", ["pixelmoth", "byteharbor", "fernlight"]],
  ["warning", "Bits", ["quietkey", "hexagram"]],
  ["extra", "New followers", ["nightowl_42", "lumen_fox", "graywave", "kitebox", "ostrander"]],
  [null, "Thanks for watching", ["See you next stream"]],
];

function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs ?? {})) if (value !== undefined && value !== null) el.setAttribute(name, value === true ? "" : value);
  el.append(...children);
  return el;
}

function richTextNodes(value) {
  const frag = document.createDocumentFragment();
  value.split(/\n|\\n/).forEach((line, i) => {
    if (i) frag.append(document.createElement("br"));
    line.split("*").forEach((seg, j) => {
      if (!seg) return;
      if (j % 2) frag.append(h("b", null, seg));
      else frag.append(seg);
    });
  });
  return frag;
}

function socialPairs(value) {
  if (Array.isArray(value)) return value.map((pair) => [String(pair?.[0] ?? ""), String(pair?.[1] ?? "")]);
  if (String(value) === "") return [];
  return String(value)
    .split("|")
    .map((pair) => {
      const at = pair.indexOf(":");
      return at < 0 ? ["", pair] : [pair.slice(0, at), pair.slice(at + 1)];
    });
}

function readGoal(text) {
  const [value, max] = String(text).split("/").map((n) => Number(n.trim()));
  return { value, max };
}

function resolve(spec, given) {
  const read = (name) => (Object.hasOwn(spec.fields, name) ? (Object.hasOwn(given, name) && given[name] != null ? given[name] : spec.fields[name]) : undefined);
  const text = (name) => {
    const value = read(name);
    return value === undefined ? undefined : String(value);
  };
  return { read, text };
}

function build(name, spec, given, has, camera) {
  const { read, text } = resolve(spec, given);
  const layer = (id, el) => {
    el.setAttribute("data-layer", id);
    if (!has(id)) el.setAttribute("data-off", "");
    return el;
  };

  const kicker = (tone) => h("span", { class: "sd-scene-kicker", "data-tone": tone }, h("span", { class: "sd-live" }), richTextNodes(text("kicker")));
  const title = (size) => h("p", { class: "sd-scene-title", "data-size": size, "data-font": "leon-sans" }, richTextNodes(text("title")));
  const line = (tone) => h("p", { class: "sd-scene-line", "data-tone": tone }, richTextNodes(text("line")));

  const timerSeconds = () => {
    const seconds = Math.round(Number(text("timer")));
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : Math.round(Number(spec.fields.timer));
  };

  const labels = () => [
    layer("latest", h("span", { class: "sd-scene-label", "data-tone": "extra" }, h("span", { class: "sd-scene-label-kind" }, "Follow"), h("span", { "data-sd-latest": "follow" }, text("follow")))),
    layer("latest", h("span", { class: "sd-scene-label", "data-tone": "success" }, h("span", { class: "sd-scene-label-kind" }, "Sub"), h("span", { "data-sd-latest": "sub" }, text("sub")))),
  ];

  const socials = () => {
    const pairs = socialPairs(read("socials"));
    if (!pairs.length) return [];
    return [layer("socials", h("span", { class: "sd-scene-bar-end" }, ...pairs.map(([label, value]) => h("span", null, h("b", null, label), value))))];
  };

  const rain = (extra) => h("canvas", { class: `sd-rain ${extra}`, "data-sd-rain": "play", "aria-hidden": "true" });
  const backdrop = (side) => [layer("bg", rain("sd-scene-layer")), layer("bg", h("div", { class: "sd-scene-fade", "data-side": side }))];
  const alertCard = (place) =>
    layer(
      "alerts",
      h("div", { class: "sd-stream-alert", "data-place": place, role: "status", hidden: true }, h("div", { class: "sd-stream-alert-body" }, h("span", { class: "sd-stream-alert-kind" }), h("span", { class: "sd-stream-alert-name" }), h("span", { class: "sd-stream-alert-detail" }))),
    );

  if (name === "start") {
    const seconds = timerSeconds();
    return [
      ...backdrop(undefined),
      layer("title", h("div", { class: "sd-scene-copy" }, kicker(), title(), h("span", { class: "sd-scene-count" }, h("small", null, "Live in"), h("span", { "data-sd-timer": String(seconds) }, clock(seconds))), line())),
      h("div", { class: "sd-scene-bar" }, ...labels(), ...socials()),
      alertCard(),
    ];
  }

  if (name === "game") {
    const fallback = readGoal(spec.fields.goal);
    const given = readGoal(text("goal"));
    const value = Number.isFinite(given.value) ? given.value : fallback.value;
    const max = Number.isFinite(given.value) && Number.isFinite(given.max) ? given.max : fallback.max;
    const cap = Number(max) || 1;
    const lit = Math.min(cap, value || 0);
    const feed = h("div", { class: "sd-cam-feed", "data-sd-slot": "cam", "aria-hidden": "true" }, ...(camera === "hole" ? [] : [rain("sd-cam-rain")]));
    return [
      h("div", { class: "sd-scene-labels" }, ...labels()),
      layer(
        "cam",
        h(
          "div",
          { class: "sd-cam", "data-camera": camera },
          h("span", { class: "sd-mascot sd-cam-mascot", "data-sd-mascot": "iris", "data-mood": "calm", role: "img", "aria-label": "IRIS, calm" }),
          feed,
          h("div", { class: "sd-cam-tag" }, h("span", null, text("name")), h("span", null, h("span", { class: "sd-live" }), "Live")),
        ),
      ),
      layer(
        "goal",
        h(
          "div",
          { class: "sd-scene-goal", "data-sd-goal": "sub", "data-value": String(value), "data-max": String(max) },
          h("div", { class: "sd-scene-goal-head" }, h("span", null, text("goallabel")), h("b", { "data-sd-goal-value": true }, `${lit} / ${cap}`)),
          h("div", { class: "sd-cells", role: "presentation" }),
        ),
      ),
      alertCard("top"),
    ];
  }

  if (name === "brb") {
    return [
      ...backdrop("center"),
      layer("title", h("div", { class: "sd-scene-copy", "data-align": "center" }, kicker(), title(), h("span", { class: "sd-scene-kicker" }, richTextNodes(text("away")), " ", h("span", { "data-sd-timer": "up" }, clock(0))))),
      h("div", { class: "sd-scene-bar" }, ...labels(), ...socials()),
      alertCard(),
    ];
  }

  return [
    ...backdrop(undefined),
    layer("title", h("div", { class: "sd-scene-copy" }, kicker("danger"), title("md"), line("accent"))),
    layer(
      "credits",
      h("div", { class: "sd-credits" }, h("div", { class: "sd-credits-roll" }, ...CREDITS.map(([tone, heading, names]) => h("section", { "data-tone": tone }, h("h3", null, heading), ...names.map((who) => h("span", null, who)))))),
    ),
    h(
      "div",
      { class: "sd-scene-bar" },
      layer("stats", h("span", { class: "sd-scene-label", "data-tone": "extra" }, h("span", { class: "sd-scene-label-kind" }, "Followers today"), h("span", null, "+24"))),
      layer("stats", h("span", { class: "sd-scene-label", "data-tone": "success" }, h("span", { class: "sd-scene-label-kind" }, "Subs today"), h("span", null, "+6"))),
    ),
  ];
}

const rendered = new WeakMap();

/**
 * Draw a scene into `root`, which becomes the `.sd-scene`. Calling it again on
 * the same root replaces the scene; call `mountStream` on the result afterwards.
 *
 * @param {HTMLElement} root
 * @param {{ scene: string, fields?: Record<string, unknown>, layers?: Iterable<string>, camera?: "frame" | "hole" }} options
 */
export function renderScene(root, { scene, fields = {}, layers, camera = "frame" } = {}) {
  if (typeof scene !== "string" || !Object.hasOwn(SCENE_TABLE, scene)) throw new Error(`Unknown scene ${JSON.stringify(scene)}; use ${Object.keys(SCENE_TABLE).join(", ")}`);
  if (camera !== "frame" && camera !== "hole") throw new Error(`Unknown camera ${JSON.stringify(camera)}; use "frame" or "hole"`);
  rendered.get(root)?.dispose();

  const spec = SCENE_TABLE[scene];
  const shown = new Set(layers ?? spec.layers);
  root.classList.add("sd-scene");
  root.dataset.scene = scene;
  root.dataset.sdCheckIgnore = "type";
  root.toggleAttribute("data-clear", spec.clear || !shown.has("bg"));
  root.replaceChildren(...build(scene, spec, fields ?? {}, (id) => shown.has(id), camera));
  initArt(root);
  const rains = initRain(root);

  const view = {
    scene: root,
    slots: () => sceneSlots(root),
    dispose() {
      if (rendered.get(root) !== view) return;
      for (const rain of rains) rain.destroy();
      root.replaceChildren();
      root.classList.remove("sd-scene");
      delete root.dataset.scene;
      delete root.dataset.sdCheckIgnore;
      root.removeAttribute("data-clear");
      rendered.delete(root);
    },
  };
  rendered.set(root, view);
  return view;
}

/**
 * The rectangle of every slot a scene leaves for a native source, in the
 * scene's 1920x1080 units: `{ cam: { x, y, width, height } }`. A slot whose
 * layer is off is left out.
 */
export function sceneSlots(root) {
  const frame = root.getBoundingClientRect();
  const k = 1920 / (frame.width || 1920);
  const round = (n) => Math.round(n * 100) / 100;
  const slots = {};
  for (const el of root.querySelectorAll("[data-sd-slot]")) {
    if (!el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    slots[el.dataset.sdSlot] = { x: round((r.left - frame.left) * k), y: round((r.top - frame.top) * k), width: round(r.width * k), height: round(r.height * k) };
  }
  return slots;
}
