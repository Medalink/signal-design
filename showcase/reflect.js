/**
 * Reflect reviewer: a mock transcript review page built from Signal parts. The
 * clock is simulated (no media file), and every name, number and address in
 * reflect-data.js is invented.
 */
import { mountBar, savedScrollbars } from "./viewport.js";
import { init, toast } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { VIDEO, PARAGRAPHS, CHAPTERS, SLATES, REFERENCES, GLOSSARY, CATALOG, QC } from "./reflect-data.js";

mountBar();
for (const slot of document.querySelectorAll("[data-ic]")) {
  slot.insertAdjacentHTML("afterend", icon(slot.dataset.ic));
  slot.nextElementSibling.classList.add(...slot.classList);
  slot.remove();
}
init({ scrollbars: savedScrollbars() });

const $ = (id) => document.getElementById(id);
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

const MARKER = /^([^[]*)\[(\d+)(?:>([^\]]+)|<([^\]]+))?\](.*)$/;
const LEAD_WORDS = 8;
const CAPTION_WORDS = 4;
const SLATE_SECONDS = 4;

function pad(n, width = 2) {
  return String(n).padStart(width, "0");
}

function clock(t, fraction = true) {
  const minutes = Math.floor(t / 60);
  const seconds = t - minutes * 60;
  return fraction ? `${pad(minutes)}:${seconds.toFixed(2).padStart(5, "0")}` : `${pad(minutes)}:${pad(Math.floor(seconds))}`;
}

function stamp(t, comma) {
  const whole = Math.floor(t);
  const ms = Math.round((t - whole) * 1000);
  return `${pad(Math.floor(whole / 3600))}:${pad(Math.floor((whole % 3600) / 60))}:${pad(whole % 60)}${comma ? "," : "."}${pad(ms, 3)}`;
}

function steadyConfidence(i) {
  const x = Math.sin((i + 1) * 12.9898) * 43758.5453;
  return 0.8 + (x - Math.floor(x)) * 0.19;
}

function parseWords() {
  const list = [];
  PARAGRAPHS.forEach((paragraph, p) => {
    const end = PARAGRAPHS[p + 1]?.t ?? VIDEO.duration;
    const tokens = paragraph.text.split(/\s+/);
    const weights = tokens.map((token) => token.replace(/\[[^\]]*\]/g, "").length + 2);
    const total = weights.reduce((a, b) => a + b, 0);
    const span = (end - paragraph.t) * 0.94;
    let at = paragraph.t;
    tokens.forEach((token, k) => {
      const marker = MARKER.exec(token);
      const plain = /^(.*?)([.,?!;:]*)$/.exec(token);
      const length = (weights[k] / total) * span;
      list.push({
        i: list.length,
        para: p,
        first: k === 0,
        t: at,
        end: at + length,
        core: marker ? marker[1] : plain[1],
        post: marker ? marker[5] : plain[2],
        c: marker ? Number(marker[2]) / 100 : steadyConfidence(list.length),
        alt: marker?.[3] ?? null,
        orig: marker?.[4] ?? null,
        v: false,
        edited: false,
      });
      at += length;
    });
  });
  return list;
}

const words = parseWords();
const total = VIDEO.duration;

const state = {
  now: 0,
  playing: false,
  stopAt: null,
  sel: -1,
  mode: "queue",
  thresh: 0.75,
  preroll: 1.5,
  query: "",
  caption: true,
  slate: -1,
  dirty: false,
  muted: false,
};

const SMALL = new Set(["a", "an", "and", "at", "by", "for", "in", "of", "on", "or", "the", "to"]);
const glossary = new Map(GLOSSARY.map((term) => [term.toLowerCase(), term]));

function naturalCase(line) {
  const text = line
    .split(" ")
    .map((token, k) => {
      const lower = token.toLowerCase();
      if (token.includes(".")) return lower;
      if (/\d/.test(token)) return token;
      if (glossary.has(lower)) return glossary.get(lower);
      if (k > 0 && SMALL.has(lower)) return lower;
      return lower[0].toUpperCase() + lower.slice(1);
    })
    .join(" ");
  return text[0].toUpperCase() + text.slice(1);
}

const isFlagged = (w) => Boolean(w.alt) || w.c < state.thresh;
const isOpen = (w) => isFlagged(w) && !w.v;

function stateOf(w) {
  if (w.v) return "verified";
  if (w.alt) return "alt";
  if (w.orig) return "fixed";
  if (w.c < state.thresh) return "low";
  return null;
}

function playingIndex() {
  let lo = 0;
  let hi = words.length - 1;
  if (state.now < words[0].t) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (words[mid].t <= state.now) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function chapterIndex() {
  let found = 0;
  CHAPTERS.forEach((chapter, k) => {
    if (chapter.t <= state.now) found = k;
  });
  return found;
}

function matches(w) {
  return state.query.length > 1 && w.core.toLowerCase().includes(state.query);
}

function wordHtml(w, tabStop, playing) {
  const st = stateOf(w);
  const spoken = (text) => `<span class="sd-sr-only">${text}</span>`;
  const note = {
    low: `${Math.round(w.c * 100)}%${spoken(" confidence")}`,
    alt: `${spoken("second model heard ")}→${escape(w.alt ?? "")}`,
    fixed: `${spoken("fixed from ")}←${escape(w.orig ?? "")}`,
  }[st] ?? "";
  const attrs = [`class="sd-word"`, `role="button"`, `tabindex="${w.i === tabStop ? 0 : -1}"`, `data-i="${w.i}"`];
  if (st) attrs.push(`data-state="${st}"`);
  if (st === "low") attrs.push(`style="--conf: ${w.c.toFixed(2)}"`);
  if (w.i === state.sel) attrs.push(`aria-current="true"`);
  if (w.i === playing) attrs.push("data-playing");
  if (matches(w)) attrs.push("data-match");
  const body = escape(w.core + w.post) + (st === "verified" ? spoken(" verified") : "");
  return `<span ${attrs.join(" ")}>${body}${note ? `<span class="sd-word-note">${note}</span>` : ""}</span>`;
}

function lineHtml(from, to, tabStop, playing) {
  const items = [];
  for (let i = from; i <= to; i += 1) items.push(wordHtml(words[i], tabStop, playing));
  const t = words[from].t;
  return `<p class="sd-words"><time class="sd-word-time" datetime="PT${t.toFixed(2)}S">${clock(t)}</time> ${items.join(" ")}</p>`;
}

function queueWindows() {
  const windows = [];
  for (const w of words) {
    if (!isOpen(w)) continue;
    const from = Math.max(0, w.i - LEAD_WORDS);
    const to = Math.min(words.length - 1, w.i + LEAD_WORDS);
    const last = windows[windows.length - 1];
    if (last && from <= last[1] + 1) last[1] = to;
    else windows.push([from, to]);
  }
  return windows;
}

const transcript = $("transcript");
const scrub = $("scrub");
const input = $("word-input");

let lastFixes = "";

function render() {
  const hadFocus = transcript.contains(document.activeElement);
  const playing = playingIndex();
  const open = words.filter(isOpen);
  const flagged = words.filter(isFlagged);
  const lines = state.mode === "all" ? PARAGRAPHS.map((_, p) => [words.findIndex((w) => w.para === p), words.findLastIndex((w) => w.para === p)]) : queueWindows();

  const visible = [];
  for (const [from, to] of lines) for (let i = from; i <= to; i += 1) visible.push(i);
  const tabStop = visible.includes(state.sel) ? state.sel : (visible[0] ?? -1);

  transcript.innerHTML = lines.length
    ? lines.map(([from, to]) => lineHtml(from, to, tabStop, playing)).join("")
    : `<p class="sd-meta">All flagged words verified.</p>`;

  $("mode-queue").textContent = `Flagged queue (${open.length})`;
  $("mode-all").textContent = `All words (${words.length})`;
  const found = state.query.length > 1 ? words.filter(matches).length : 0;
  $("queue-meta").textContent = state.query.length > 1 ? `${found} ${found === 1 ? "match" : "matches"}` : "";

  const badge = $("video-badge");
  badge.textContent = open.length ? `${open.length} flagged` : "All verified";
  badge.dataset.tone = open.length ? "pending" : "success";

  $("sb-words").textContent = `${words.length} words`;
  $("sb-review").textContent = `${flagged.length - open.length} of ${flagged.length} flagged reviewed`;
  $("sb-fixes").textContent = `${words.filter((w) => w.orig).length} automatic fixes`;
  $("sb-save").textContent = state.dirty ? "Unsaved changes" : "Saved";
  $("sb-dot").dataset.tone = state.dirty ? "pending" : "success";

  scrub.querySelectorAll(".sd-scrub-flag").forEach((flag) => flag.remove());
  scrub.insertAdjacentHTML(
    "beforeend",
    flagged.map((w) => `<i class="sd-scrub-flag" data-tone="${w.v ? "success" : w.alt ? "danger" : "pending"}" style="--at: ${(w.t / total).toFixed(4)}"></i>`).join(""),
  );

  renderFixes();
  renderEdit();
  if (hadFocus) transcript.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
}

function itemHtml({ t, title, sub, attrs = "" }) {
  return `<button type="button" class="sd-item" data-wrap data-t="${t}" ${attrs}><time class="sd-item-time">${clock(t)}</time><span class="sd-item-body"><span class="sd-item-title">${escape(title)}</span>${sub ? `<span class="sd-item-sub">${escape(sub)}</span>` : ""}</span></button>`;
}

function renderFixes() {
  const fixes = words.filter((w) => w.orig);
  const html = fixes.map((w) => itemHtml({ t: w.t, title: `${w.orig} → ${w.core}`, attrs: `data-word="${w.i}"` })).join("");
  $("fixes-count").textContent = String(fixes.length);
  if (html === lastFixes) return;
  lastFixes = html;
  $("fixes").innerHTML = html;
}

function renderAside() {
  $("chapters").innerHTML = CHAPTERS.map((chapter, k) => itemHtml({ t: chapter.t, title: chapter.title, attrs: `data-chapter="${k}"` })).join("");
  $("chapters-count").textContent = String(CHAPTERS.length);

  const list = (rows) => rows.map(([key, value]) => `<dt>${escape(key)}</dt><dd>${[].concat(value).map(escape).join("<br>")}</dd>`).join("");
  $("catalog").innerHTML = list(CATALOG);

  const confidences = words.map((w) => w.c).sort((a, b) => a - b);
  const mean = confidences.reduce((a, b) => a + b, 0) / confidences.length;
  const p10 = confidences[Math.floor(confidences.length * 0.1)];
  $("qc").innerHTML = list([...QC, ["Word confidence", `${Math.round(mean * 100)}% average · ${Math.round(p10 * 100)}% at the 10th percentile`]]);

  $("refs").innerHTML = REFERENCES.map((ref) => itemHtml({ t: ref.t, title: ref.reference, sub: ref.source.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) })).join("");
  $("refs-count").textContent = String(REFERENCES.length);

  $("glossary").innerHTML = GLOSSARY.map((term) => `<span class="sd-badge">${escape(term)}</span>`).join("");

  $("slates").innerHTML = SLATES.map((slate, k) => {
    const [first, ...rest] = slate.lines.map(naturalCase);
    return itemHtml({ t: slate.t, title: first, sub: rest.join(" · "), attrs: `data-slate="${k}"` });
  }).join("");
  $("slates-count").textContent = String(SLATES.length);

  $("video-title").textContent = VIDEO.name;
  $("video-meta").textContent = `${words.length} words · ${clock(total, false)} · STT ${VIDEO.sttSeconds} s · ${Math.round(total / VIDEO.sttSeconds)}×`;
  scrub.innerHTML = CHAPTERS.map((chapter, k) => `<span class="sd-scrub-chapter" style="--from: ${k === 0 ? 0 : (chapter.t / total).toFixed(4)}; --to: ${((CHAPTERS[k + 1]?.t ?? total) / total).toFixed(4)}"></span>`).join("");
}

function renderEdit() {
  const w = words[state.sel];
  const badge = $("word-badge");
  const useAlt = $("use-alt");
  const replaceAll = $("replace-all");
  for (const id of ["word-input", "apply", "keep"]) $(id).disabled = !w;
  if (!w) {
    badge.textContent = "No word selected";
    delete badge.dataset.tone;
    useAlt.disabled = true;
    useAlt.textContent = "Use alt";
    replaceAll.hidden = true;
    $("word-time").textContent = clock(0);
    return;
  }
  const st = stateOf(w);
  const tones = { low: "pending", alt: "danger", fixed: undefined, verified: "success" };
  badge.textContent = st === "alt" ? `Second model heard ${w.alt}` : st === "fixed" ? `Fixed from ${w.orig}` : st === "verified" ? "Verified" : `${Math.round(w.c * 100)}% confidence`;
  if (tones[st]) badge.dataset.tone = tones[st];
  else delete badge.dataset.tone;
  $("word-time").textContent = clock(w.t);
  useAlt.disabled = !w.alt || w.v;
  useAlt.textContent = w.alt && !w.v ? `Use “${w.alt}”` : "Use alt";
  const same = words.filter((x) => !x.v && x.core.toLowerCase() === w.core.toLowerCase()).length;
  replaceAll.hidden = same < 2 || w.v;
  replaceAll.textContent = `Replace all ${same}`;
}

function syncClock() {
  const playing = playingIndex();
  const chapter = chapterIndex();
  scrub.style.setProperty("--progress", (state.now / total).toFixed(4));
  scrub.setAttribute("aria-valuemin", "0");
  scrub.setAttribute("aria-valuemax", String(Math.round(total)));
  scrub.setAttribute("aria-valuenow", String(Math.round(state.now)));
  scrub.setAttribute("aria-valuetext", `${clock(state.now, false)} of ${clock(total, false)}, ${CHAPTERS[chapter].title}`);
  $("clock-now").textContent = clock(state.now);
  $("clock-total").textContent = clock(total);
  $("chapter-badge").textContent = CHAPTERS[chapter].title;
  scrub.querySelectorAll(".sd-scrub-chapter").forEach((span, k) => (k === chapter ? span.setAttribute("aria-current", "true") : span.removeAttribute("aria-current")));
  document.querySelectorAll("#chapters .sd-item").forEach((item, k) => (k === chapter ? item.setAttribute("aria-current", "true") : item.removeAttribute("aria-current")));

  const previous = transcript.querySelector("[data-playing]");
  if (previous && Number(previous.dataset.i) !== playing) previous.removeAttribute("data-playing");
  transcript.querySelector(`[data-i="${playing}"]`)?.setAttribute("data-playing", "");

  const slate = $("slate");
  const frame = $("frame");
  if (state.slate >= 0) {
    const lines = SLATES[state.slate].lines.map(naturalCase);
    slate.innerHTML = lines.map((line) => `<span>${escape(line)}</span>`).join("");
  }
  slate.hidden = state.slate < 0;
  frame.dataset.view = state.slate < 0 ? "scene" : "slate";

  const caption = $("caption");
  const showCaption = state.caption && state.slate < 0 && playing >= 0;
  caption.hidden = !showCaption;
  if (showCaption && caption.dataset.at !== String(playing)) {
    caption.dataset.at = String(playing);
    const from = Math.max(0, playing - CAPTION_WORDS);
    const to = Math.min(words.length - 1, playing + CAPTION_WORDS);
    const parts = [];
    for (let i = from; i <= to; i += 1) {
      const text = escape(words[i].core + words[i].post);
      parts.push(i === playing ? `<mark class="sd-mark" data-mark="find">${text}</mark>` : text);
    }
    caption.innerHTML = parts.join(" ");
  }

  $("play").textContent = state.playing ? "Pause" : "Play";
}

let timer = 0;
let lastTick = 0;

function setPlaying(on) {
  if (on && state.now >= total) state.now = 0;
  state.playing = on;
  clearInterval(timer);
  if (on) {
    lastTick = performance.now();
    timer = setInterval(tick, 100);
  } else {
    state.stopAt = null;
  }
  syncClock();
}

function tick() {
  const at = performance.now();
  const before = state.now;
  state.now = Math.min(total, state.now + (at - lastTick) / 1000);
  lastTick = at;
  SLATES.forEach((slate, k) => {
    if (before < slate.t && state.now >= slate.t) state.slate = k;
  });
  if (state.slate >= 0 && state.now > SLATES[state.slate].t + SLATE_SECONDS) state.slate = -1;
  if (state.now >= total || (state.stopAt !== null && state.now >= state.stopAt)) setPlaying(false);
  else syncClock();
}

function seek(t, { caption = true, slate = -1 } = {}) {
  state.now = clamp(t, 0, total);
  state.caption = caption;
  state.slate = slate;
  state.stopAt = null;
  lastTick = performance.now();
  syncClock();
}

function paintSelection() {
  transcript.querySelectorAll(".sd-word[aria-current]").forEach((node) => node.removeAttribute("aria-current"));
  transcript.querySelectorAll('.sd-word[tabindex="0"]').forEach((node) => node.setAttribute("tabindex", "-1"));
  const node = transcript.querySelector(`[data-i="${state.sel}"]`);
  node?.setAttribute("aria-current", "true");
  node?.setAttribute("tabindex", "0");
  return node;
}

function select(i, { play = false, scroll = true } = {}) {
  const w = words[i];
  if (!w) return;
  state.sel = i;
  if (!transcript.querySelector(`[data-i="${i}"]`)) {
    state.mode = "all";
    syncMode();
    render();
  }
  input.value = w.core;
  seek(w.t - state.preroll);
  if (play) replay();
  const node = paintSelection();
  if (scroll && !matchMedia("(max-width: 47.99rem)").matches) node?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  renderEdit();
}

function replay() {
  const w = words[state.sel];
  if (!w) return;
  seek(w.t - state.preroll);
  setPlaying(true);
  state.stopAt = w.end + 1;
}

function openAfter(i, step) {
  const open = words.filter(isOpen);
  if (!open.length) return null;
  if (step > 0) return (open.find((w) => w.i > i) ?? open[0]).i;
  return ([...open].reverse().find((w) => w.i < i) ?? open[open.length - 1]).i;
}

function commit(indexes, text) {
  const from = state.sel;
  for (const i of indexes) {
    const w = words[i];
    const next = text.trim() || w.core;
    if (next !== w.core) w.edited = true;
    w.core = next;
    w.v = true;
  }
  state.dirty = true;
  const next = openAfter(from, 1);
  if (next !== null) state.sel = next;
  render();
  if (next !== null) select(next, { play: true });
  else paintSelection();
  if (next !== null && document.activeElement === input) input.select();
}

function applyCase(old, replacement) {
  return old[0] === old[0].toUpperCase() && old[0] !== old[0].toLowerCase() ? replacement[0].toUpperCase() + replacement.slice(1) : replacement;
}

function replaceEverywhere() {
  const w = words[state.sel];
  const text = input.value.trim();
  if (!w || !text) return;
  const key = w.core.toLowerCase();
  const targets = words.filter((x) => !x.v && x.core.toLowerCase() === key);
  for (const x of targets) {
    x.core = x.i === w.i ? text : applyCase(x.core, text);
    x.edited = true;
  }
  commit(
    targets.map((x) => x.i),
    "",
  );
  toast(`Replaced ${targets.length} “${key}” with “${text}”`);
}

function save() {
  if (!state.dirty) return;
  const reviewed = words.filter((w) => w.v).length;
  state.dirty = false;
  render();
  toast(`Saved ${reviewed} reviewed words`, { tone: "success" });
}

function cues() {
  const out = [];
  let current = [];
  for (const w of words) {
    current.push(w);
    if (current.length >= 9 || /[.?!]$/.test(w.post)) {
      out.push(current);
      current = [];
    }
  }
  if (current.length) out.push(current);
  return out;
}

function download(kind) {
  const comma = kind === "srt";
  const body = cues()
    .map((cue, k) => `${comma ? `${k + 1}\n` : ""}${stamp(cue[0].t, comma)} --> ${stamp(cue[cue.length - 1].end, comma)}\n${cue.map((w) => w.core + w.post).join(" ")}\n`)
    .join("\n");
  const blob = new Blob([comma ? body : `WEBVTT\n\n${body}`], { type: "text/plain" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${VIDEO.name.replace(/\.[^.]+$/, "")}.${kind}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast(`Exported ${link.download}`);
}

function syncMode() {
  $("mode-queue").setAttribute("aria-pressed", String(state.mode === "queue"));
  $("mode-all").setAttribute("aria-pressed", String(state.mode === "all"));
}

function pressed(group, active) {
  group.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button === active)));
}

renderAside();
render();
syncMode();

const first = words.find(isOpen);
if (first) select(first.i, { scroll: false });
else syncClock();

// Reveal once the web fonts are in (at the latest 1.5 s), so the transcript does
// not rewrap on screen when Geist arrives: its words take a different number of
// lines than the fallback's, and a rewrap here shifts the whole page.
Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]).then(() => {
  $("shell").dataset.ready = "";
});

$("play").addEventListener("click", () => setPlaying(!state.playing));
$("back").addEventListener("click", () => seek(state.now - 1.5, { caption: state.caption, slate: state.slate }));
$("mute").addEventListener("click", (event) => {
  state.muted = !state.muted;
  event.currentTarget.setAttribute("aria-pressed", String(state.muted));
});
$("replay").addEventListener("click", replay);
$("prev").addEventListener("click", () => {
  const i = openAfter(state.sel, -1);
  if (i !== null) select(i, { play: true });
});
$("next").addEventListener("click", () => {
  const i = openAfter(state.sel, 1);
  if (i !== null) select(i, { play: true });
});

$("apply").addEventListener("click", () => words[state.sel] && commit([state.sel], input.value));
$("keep").addEventListener("click", () => words[state.sel] && commit([state.sel], words[state.sel].core));
$("use-alt").addEventListener("click", () => words[state.sel]?.alt && commit([state.sel], words[state.sel].alt));
$("replace-all").addEventListener("click", replaceEverywhere);
$("save").addEventListener("click", save);
$("export-vtt").addEventListener("click", () => download("vtt"));
$("export-srt").addEventListener("click", () => download("srt"));

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("apply").click();
  } else if (event.key === "Escape" && words[state.sel]) {
    input.value = words[state.sel].core;
  }
});

$("preroll").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  state.preroll = Number(button.dataset.preroll);
  pressed($("preroll"), button);
});

$("mode-queue").addEventListener("click", () => {
  state.mode = "queue";
  syncMode();
  render();
});
$("mode-all").addEventListener("click", () => {
  state.mode = "all";
  syncMode();
  render();
});

$("thresh").addEventListener("input", (event) => {
  state.thresh = Number(event.target.value);
  $("thresh-value").textContent = state.thresh.toFixed(2);
  render();
});

$("search").addEventListener("input", (event) => {
  state.query = event.target.value.trim().toLowerCase();
  if (state.query.length > 1) {
    state.mode = "all";
    syncMode();
  }
  render();
});
$("search").addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const hit = words.find((w) => w.i > state.sel && matches(w)) ?? words.find(matches);
  if (hit) select(hit.i);
});

transcript.addEventListener("click", (event) => {
  const node = event.target.closest(".sd-word[data-i]");
  if (node) select(Number(node.dataset.i));
});

transcript.addEventListener("keydown", (event) => {
  const node = event.target.closest(".sd-word[data-i]");
  if (!node) return;
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    select(Number(node.dataset.i));
    return;
  }
  const nodes = [...transcript.querySelectorAll(".sd-word[data-i]")];
  const at = nodes.indexOf(node);
  const target = { ArrowRight: nodes[at + 1], ArrowLeft: nodes[at - 1], Home: nodes[0], End: nodes[nodes.length - 1] }[event.key];
  if (!target) return;
  event.preventDefault();
  node.setAttribute("tabindex", "-1");
  target.setAttribute("tabindex", "0");
  target.focus();
});

document.addEventListener("click", (event) => {
  const item = event.target.closest(".sd-item[data-t]");
  if (!item) return;
  const t = Number(item.dataset.t);
  if (item.dataset.word) {
    select(Number(item.dataset.word));
  } else if (item.dataset.slate) {
    seek(t, { caption: false, slate: Number(item.dataset.slate) });
  } else {
    seek(t, { caption: false });
  }
});

function seekFromPointer(event) {
  const box = scrub.getBoundingClientRect();
  seek(((event.clientX - box.left) / box.width) * total);
}
scrub.addEventListener("pointerdown", (event) => {
  scrub.setPointerCapture(event.pointerId);
  seekFromPointer(event);
});
scrub.addEventListener("pointermove", (event) => {
  if (scrub.hasPointerCapture(event.pointerId)) seekFromPointer(event);
});
scrub.addEventListener("keydown", (event) => {
  const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[event.key];
  if (step !== undefined) seek(state.now + step);
  else if (event.key === "Home") seek(0);
  else if (event.key === "End") seek(total);
  else return;
  event.preventDefault();
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    save();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest("input, textarea, select, [contenteditable]")) return;
  if (!event.target.closest(".rf-deck, #scroll")) return;
  if (event.key === "r") replay();
  else if (event.key === "[") $("prev").click();
  else if (event.key === "]") $("next").click();
});

window.addEventListener("beforeunload", (event) => {
  if (state.dirty) event.preventDefault();
});
