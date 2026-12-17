import { buildAtlasIndex, clamp } from "./atlas-layout.js";
import { atlasControls, element } from "./atlas-controls.js";
import { atlasFocus, atlasSelection, restoreSelection } from "./atlas-focus.js";
import { atlasLayer } from "./atlas-layer.js";
import { atlasTokens, groupPalette } from "./atlas-paint.js";
import { atlasViews } from "./atlas-views.js";
import { readForSearch } from "./atlas-search.js";
import { atlasLanguage } from "./atlas-strings.js";

export { atlasStrings } from "./atlas-strings.js";

const mounts = new WeakMap();

function hasStatus(value) {
  return typeof value?.status === "string" && value.status.trim().length > 0;
}

function watchText(promise, done) {
  Promise.resolve(promise).then(value => done?.(value), () => done?.(null, true));
  return () => { done = null; };
}

export function getAtlas(root) {
  return mounts.get(root);
}

export function mountAtlas(root, spec, options = {}) {
  const views = options.views ? [...new Set(options.views)].map(id => atlasViews.find(v => v.id === id)) : atlasViews;
  if (!views.length || views.includes(undefined)) throw new RangeError("Atlas needs at least one valid view");
  const initial = options.view ?? views[0].id;
  if (!views.some(v => v.id === initial)) throw new RangeError("Unknown Atlas view " + initial);
  let currentLanguage = atlasLanguage(options);
  const language = {
    t: (key, ...args) => currentLanguage.t(key, ...args),
    number: value => currentLanguage.number(value),
    compact: value => currentLanguage.compact(value),
  };
  const { t, number } = language;
  let index = buildAtlasIndex(spec, language);
  mounts.get(root)?.destroy();
  const events = new AbortController();
  const { signal } = events;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scheme = matchMedia("(prefers-color-scheme: light)");
  const instances = new Map(), resolved = new Map(), pointers = new Map();
  const cameras = new Map(), pending = new Map();
  const statuses = new Map();
  const failed = new Map(), waiters = new Set(), waitingText = new Set();
  let frame = 0;
  let started, settled;
  let searchFrame = 0;
  let searchRead, firstVisible, lazyCount;
  let label = options.label;
  let instance, tokens, focus, series, preset, linkFilter, linkPreference;
  let raf = 0, visible = true, moved = false, scanning = null, revision = 0;
  let width = 0, height = 0, lastCamera;
  const state = { view: initial, activeLayers: [], showLinks: true, search: "", preset: null, selection: null, hover: null, progress: 1 };
  const cache = atlasLayer(schedule, reduced);
  const ui = atlasControls(root, views, {
    t, number, setView, setSearch, applyPreset, zoomBy, reset, sweep, reference, statusOf,
    textOf: (unit, translating) => translating && failed.has(unit) ? t("unavailable") : textOf(unit, !instance?.showing?.(unit)),
    toggleLinks: () => setShowLinks(!state.showLinks),
    toggleLayer(id) {
      const active = new Set(state.activeLayers);
      if (!active.delete(id)) active.add(id);
      setLayers([...active]);
    },
    openResult() {
      const unit = state.found.values().next().value;
      if (unit) select({ unit });
    },
    clear() { select(null); canvas.focus({ preventScroll: true }); },
    read() { if (focus) flyTo({ mode: "read", ...focus.anchor }); },
    follow(unit) {
      select({ unit });
      if (instance.readable && camera().zoom >= 7.5) flyTo({ mode: "read", ...unit });
      canvas.focus({ preventScroll: true });
    },
  });
  const { canvas } = ui;
  const ctx = canvas.getContext("2d");

  function emit(name, detail = {}) {
    if (!signal.aborted) root.dispatchEvent(new CustomEvent("sd:atlas-" + name, { detail: { view: state.view, ...detail }, bubbles: true }));
  }

  function describe(item) {
    if (!item) return null;
    const { sectionId, position, unitId } = item.unit;
    const selection = { type: item.type, id: item.id, sectionId, position, unitId, layerId: item.layerId, block: item.block, linkIndex: item.linkIndex, start: item.start, end: item.end };
    if (item.type === "link") {
      const to = index.units[index.links.to[item.linkIndex]];
      selection.to = { sectionId: to.sectionId, position: to.position, unitId: to.unitId };
    }
    return selection;
  }

  function filters() {
    const { view, activeLayers, showLinks, search, preset } = state;
    return { view, activeLayers: [...activeLayers], showLinks, search, preset };
  }

  function camera() {
    return instance.camera?.snapshot?.() ?? null;
  }

  function reference(unit) {
    const section = index.sections.get(unit.sectionId);
    if (unit.reference) return unit.reference;
    return (section.shortTitle ?? section.title) + " " + unit.chapter + ":" + unit.label;
  }

  function searchCount() {
    const partial = lazyCount && (options.completeSearch === false || pending.size);
    ui.searchCount(state, searchRead ? "searching" : partial ? "readMatches" : null);
  }

  function textReceived(unit) {
    if (state.query && !paintFailure && !searchFrame && resolved.get(unit)?.toLowerCase().includes(state.query)) {
      searchFrame = requestAnimationFrame(() => filterChanged(false));
      if (settled) invalidate();
    }
    searchRead?.answered(unit);
    if (!searchRead && !pending.size && !searchFrame && state.query) searchCount();
    if (waitingText.has(unit)) schedule();
  }

  function stopSearch() {
    searchRead?.stop();
    searchRead = null;
  }

  function startSearch(retry = false) {
    stopSearch();
    if (!state.search.trim() || !lazyCount) return;
    if (options.completeSearch === false) {
      if (retry) for (const unit of failed.keys()) textOf(unit, true);
      return;
    }
    if (resolved.size + statuses.size + (retry ? 0 : failed.size) === lazyCount) return;
    const retries = retry ? new Set(failed.keys()) : null;
    const view = camera();
    const anchor = firstVisible ?? focus?.anchor ?? (view?.zoom > 1 ? index.at(view.x, view.y) : index.units[0]);
    const start = index.blocks[index.unitBlock[anchor.index]].start;
    searchRead = readForSearch(index, start, unit => {
      if (unit.text != null || resolved.has(unit) || statuses.has(unit)) return false;
      if (failed.has(unit) && !retries?.has(unit)) return false;
      textOf(unit, true);
      return pending.has(unit);
    }, () => {
      searchRead = null;
      if (!searchFrame) searchCount();
    });
  }

  function statusOf(unit) {
    if (unit.text != null || resolved.has(unit)) return null;
    if (statuses.has(unit)) return "host";
    return failed.has(unit) ? "unavailable" : "loading";
  }

  function textOf(unit, retry = false) {
    if (unit.text != null) return unit.text;
    if (resolved.has(unit)) return resolved.get(unit) ?? reference(unit);
    if (statuses.has(unit)) return statuses.get(unit);
    if (pending.has(unit)) return t("loading");
    if (!retry && failed.get(unit) >= frame - 1) {
      failed.set(unit, frame);
      return t("unavailable");
    }
    failed.delete(unit);
    let text;
    try {
      text = spec.resolveText?.(unit.sectionId, unit.position);
    } catch (error) {
      text = Promise.reject(error);
    }
    const store = value => {
      if (hasStatus(value)) {
        statuses.set(unit, value.status);
        return value.status;
      }
      const passage = typeof value === "string" ? value : null;
      if (passage === null) unit.dir = "auto";
      resolved.set(unit, passage);
      return passage ?? reference(unit);
    };
    if (text?.then) {
      const languageAtRead = currentLanguage;
      const done = (value, unavailable = false) => {
        if (!pending.delete(unit)) return;
        if (languageAtRead !== currentLanguage && hasStatus(value)) {
          if (state.query || ui.texts.has(unit)) {
            const content = textOf(unit);
            ui.texts.get(unit)?.(content);
          }
          if (waitingText.has(unit)) schedule();
          return;
        }
        if (unavailable) failed.set(unit, frame);
        const content = unavailable ? t("unavailable") : store(value);
        ui.texts.get(unit)?.(content);
        textReceived(unit);
      };
      pending.set(unit, watchText(text, done));
      return t("loading");
    }
    const content = store(text);
    if (state.query) textReceived(unit);
    return content;
  }

  function invalidate() {
    started = performance.now();
    settled = null;
    schedule();
  }

  function whenSettled() {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (paintFailure) return Promise.reject(paintFailure.error);
    if (settled && fillHeight !== undefined && root.clientHeight !== fillHeight) {
      layoutChanged = true;
      invalidate();
    }
    if (settled && (instance.pending || resized(canvas.clientWidth, canvas.clientHeight))) invalidate();
    if (settled) return Promise.resolve(settled);
    return new Promise((resolve, reject) => waiters.add({ resolve, reject }));
  }

  function schedule() {
    if (!raf && visible && !document.hidden && !signal.aborted && !paintFailure) raf = requestAnimationFrame(tick);
  }

  let hoverFocus, paintFailure;
  function preview() {
    const hover = state.hover;
    if (!hover || !state.showLinks) return null;
    const old = hoverFocus?.selection;
    if (old?.unit !== hover.unit || old.type !== hover.type || old.id !== hover.id) {
      hoverFocus = atlasFocus(index, hover, state.linkVisible);
    }
    return hoverFocus;
  }

  function resized(w, h) {
    const ratio = Math.min(devicePixelRatio, 2);
    return w !== width || h !== height || canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio);
  }

  let layoutChanged = true, fillHeight;
  function fit() {
    layoutChanged = false;
    if (!root.hasAttribute("data-fill")) return;
    const top = root.scrollTop;
    root.removeAttribute("data-scrolling");
    fillHeight = root.clientHeight;
    if (root.scrollHeight > fillHeight) {
      root.setAttribute("data-scrolling", "");
      root.scrollTop = top;
    }
  }

  function measure() {
    if (layoutChanged) fit();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (resized(w, h)) {
      if (settled) {
        started = performance.now();
        settled = null;
      }
      width = w;
      height = h;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.textAlign = "left";
      instance.resize(width, height);
    }
    return ratio;
  }

  function tick(now) {
    raf = 0;
    if (!visible || document.hidden || signal.aborted || paintFailure) return;
    try {
      paint(now);
    } catch (error) {
      paintFailure = { error };
      cancelAnimationFrame(searchFrame);
      searchFrame = 0;
      cancelAnimationFrame(raf);
      raf = 0;
      cache.cancel();
      for (const waiter of waiters) waiter.reject(error);
      waiters.clear();
      throw error;
    }
  }

  function paint(now) {
    const ratio = measure();
    if (!ratio) return;
    if (scanning !== null) {
      state.progress = reduced.matches ? 1 : clamp((now - scanning) / 2400, 0, 1);
      if (state.progress === 1) scanning = null;
      else schedule();
    }
    frame++;
    waitingText.clear();
    firstVisible = null;
    cache.begin(width, height, ratio, revision);
    ctx.save();
    try {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = tokens.canvas;
      ctx.fillRect(0, 0, width, height);
      instance.paint(ctx, { index, state, focus, tokens, width, height, now, get hoverFocus() { return preview(); } });
    } finally {
      ctx.restore();
      cache.end();
    }
    if (state.progress < 1 || state.counts !== state.totals) {
      state.counts = state.totals;
      if (state.progress < 1) {
        const counts = new Map();
        for (const mark of state.marks) {
          if (mark.unit.index < index.units.length * state.progress) counts.set(mark.layerId, (counts.get(mark.layerId) ?? 0) + 1);
        }
        state.counts = counts;
      }
      ui.counts(state);
    }
    const next = camera();
    if (next && (lastCamera?.x !== next.x || lastCamera.y !== next.y || lastCamera.zoom !== next.zoom)) {
      lastCamera = next;
      emit("view", next);
    }
    if (waitingText.size && settled) {
      settled = null;
      started = performance.now();
    }
    if (!settled && !raf && !searchFrame && !waitingText.size && !instance.pending && !signal.aborted) {
      settled = { view: state.view, ms: performance.now() - started };
      for (const waiter of waiters) waiter.resolve(settled);
      waiters.clear();
      emit("settle", settled);
    }
  }

  function activate(view) {
    paintFailure = null;
    invalidate();
    cache.cancel();
    pointers.clear();
    state.hover = null;
    frame++;
    firstVisible = null;
    state.view = view.id;
    if (!instances.has(view.id)) {
      const pane = element("div", "sd-atlas-pane");
      const host = {
        index, pane, textOf, statusOf, reference, select, layer: cache.layer, reduced,
        schedule, invalidate,
        openLinks(unit) {
          select({ unit });
          ui.focusLink();
        },
        waitForText(unit) {
          firstVisible ??= unit;
          if (pending.has(unit)) waitingText.add(unit);
        },
        tokens: () => tokens,
        groupColor: id => state.groups.get(id)?.ink ?? tokens["chart-1"],
        groupStyle: id => state.groups.get(id)?.css ?? "var(--sd-chart-1)",
      };
      const created = index.units.length ? view.create(host) : {
        resize() {}, paint() {}, pick() { return null; }, destroy() {},
      };
      instances.set(view.id, { pane, view: created });
    }
    const entry = instances.get(view.id);
    instance = entry.view;
    ui.activate(view, instance, entry.pane);
    layoutChanged = true;
    ui.setLabel(label ?? spec.title);
    width = height = 0;
    measure();
    if (cameras.has(view.id)) {
      instance.camera?.restore(cameras.get(view.id));
      cameras.delete(view.id);
    }
    lastCamera = null;
  }

  function setView(id) {
    if (signal.aborted || state.view === id) return;
    const view = views.find(item => item.id === id);
    if (!view) throw new RangeError("Unknown Atlas view " + id);
    activate(view);
    emit("viewmode");
  }

  function select(target) {
    invalidate();
    state.selection = atlasSelection(index, target);
    state.hover = null;
    focus = atlasFocus(index, state.selection, state.linkVisible);
    ui.inspect(index, focus);
    layoutChanged = true;
    emit("select", { selection: describe(state.selection) });
  }

  function filterChanged(notify = true) {
    if (notify) invalidate();
    state.hover = hoverFocus = null;
    cancelAnimationFrame(searchFrame);
    searchFrame = 0;
    scanning = null;
    state.progress = 1;
    const query = state.search.trim().toLowerCase();
    const matches = value => value?.toLowerCase().includes(query);
    const found = new Set(), marks = [], terms = new Map(), totals = new Map();
    const active = index.layers.map(layer => state.activeLayers.includes(layer.id));
    const { links } = index;
    const kinds = links.kinds.map(kind => !preset?.linkKinds || preset.linkKinds.includes(kind));
    const showLinks = links.count > 0 && (linkPreference ?? preset?.showLinks ?? true);
    state.showLinks = showLinks;
    const key = JSON.stringify([showLinks, active, kinds]);
    const linksChanged = linkFilter !== key;
    if (linksChanged) {
      linkFilter = key;
      revision++;
      state.linkVisible = i => showLinks && kinds[links.kind[i]] && (links.layer[i] < 0 || active[links.layer[i]]);
    }
    if (query) {
      for (const unit of index.units) {
        const text = unit.text ?? resolved.get(unit);
        const ref = reference(unit).toLowerCase();
        if (matches(text) || ref.includes(query) || matches(unit.unitId)) {
          found.add(unit);
        }
      }
      if (Array.isArray(spec.links)) {
        for (let i = 0; i < links.count; i++) {
          if (!state.linkVisible(i)) continue;
          if (matches(links.labelOf(i)) || matches(links.predicateOf(i)) || matches(links.kinds[links.kind[i]])) {
            found.add(index.units[links.from[i]]);
            found.add(index.units[links.to[i]]);
          }
        }
      }
    }
    for (const unit of found) {
      const text = unit.text ?? resolved.get(unit);
      marks.push({ type: "hit", id: "search/" + unit.index, unit, layerId: "search", term: query, offset: text?.toLowerCase().indexOf(query) });
    }
    for (const layer of series) {
      if (!state.activeLayers.includes(layer.id)) continue;
      const all = !query || matches(layer.label) || matches(layer.summary);
      for (const mark of [...layer.hits, ...layer.spans]) {
        if (!all && !found.has(mark.unit) && !matches(mark.term) && !matches(mark.label)) continue;
        marks.push(mark);
        if (query) found.add(mark.unit);
      }
    }
    for (const mark of marks) {
      totals.set(mark.layerId, (totals.get(mark.layerId) ?? 0) + 1);
      if (!mark.term) continue;
      if (!terms.has(mark.unit)) terms.set(mark.unit, []);
      terms.get(mark.unit).push({ term: mark.term.toLowerCase(), layerId: mark.layerId });
    }
    Object.assign(state, { query, marks, found, terms, totals, counts: totals });
    ui.filters(state, series);
    searchCount();
    layoutChanged = true;
    ui.counts(state);
    if (state.selection && linksChanged) {
      focus = atlasFocus(index, state.selection, state.linkVisible);
      ui.inspect(index, focus);
    }
    schedule();
    if (notify) emit("filter", filters());
  }

  function setLayers(ids) {
    state.activeLayers = [...ids];
    series = index.layers.filter(l => ids.includes(l.id) || series.includes(l));
    filterChanged();
  }

  function setSearch(value) {
    if (signal.aborted) return;
    const starting = !state.search.trim();
    state.search = value;
    if (!value.trim()) stopSearch();
    else if (starting) startSearch(true);
    if (state.selection) select(null);
    filterChanged();
  }

  function setShowLinks(on) {
    linkPreference = on;
    filterChanged();
  }

  function presetFor(id) {
    return spec.presets?.find(p => p.id === id) ?? spec.presets?.[0];
  }

  function applyPreset(id, duration = 600, notify = true) {
    preset = presetFor(id);
    state.preset = preset?.id ?? null;
    state.activeLayers = [...(preset?.activeLayers ?? index.layers.map(layer => layer.id))];
    series = index.layers.filter(layer => state.activeLayers.includes(layer.id));
    linkPreference = undefined;
    state.search = "";
    stopSearch();
    if (state.selection) select(null);
    filterChanged(notify);
    flyTo(preset?.view ?? spec.initialView ?? { mode: "overview" }, { duration });
    if (preset?.sweep && duration) sweep();
  }

  function sweep() {
    if (state.selection) select(null);
    state.progress = reduced.matches ? 1 : 0;
    scanning = reduced.matches ? null : performance.now();
    if (scanning !== null) {
      state.counts = new Map();
      ui.counts(state);
    }
    invalidate();
  }

  function reset() { instance.camera?.reset(); }
  function flyTo(target, opts) { instance.camera?.flyTo(target, opts); }
  function zoomBy(factor, x, y) { instance.camera?.zoomBy(factor, x, y); }
  function pan(dx, dy) { instance.camera?.pan(dx, dy); }

  function refreshTheme() {
    const next = atlasTokens(canvas);
    if (tokens && Object.keys(next).every(key => tokens[key] === next[key])) return;
    revision++;
    tokens = next;
    state.colors = new Map(index.layers.map(layer => [layer.id, tokens[layer.tone ?? "chart-" + layer.slot]]));
    state.groups = groupPalette(index.groups, tokens);
    ui.groupColors(state.groups);
    invalidate();
  }

  function releaseViews() {
    stopSearch();
    cache.cancel();
    for (const entry of instances.values()) entry.view.destroy();
    instances.clear();
    resolved.clear();
    statuses.clear();
    for (const detach of pending.values()) detach();
    pending.clear();
    waitingText.clear();
    failed.clear();
    cancelAnimationFrame(searchFrame);
    searchFrame = 0;
  }

  function populate() {
    lazyCount = spec.resolveText ? index.units.reduce((n, unit) => n + (unit.text == null), 0) : 0;
    ui.populate(index, spec.presets ?? []);
    refreshTheme();
    activate(views.find(v => v.id === state.view));
  }

  function setLanguage(next) {
    if (signal.aborted) return;
    invalidate();
    currentLanguage = atlasLanguage(next);
    statuses.clear();
    index.translatePassages();
    ui.translate(index);
    ui.setLabel(label ?? spec.title);
    for (const { view } of instances.values()) view.translate?.();
    ui.inspect(index, focus, true);
    startSearch();
    filterChanged(false);
  }

  function update(next) {
    if (signal.aborted || next === spec || Object.keys(next).length === Object.keys(spec).length
      && Object.keys(next).every(key => next[key] === spec[key])) return;
    const nextIndex = buildAtlasIndex(next, language);
    const previous = describe(state.selection);
    const selection = restoreSelection(nextIndex, previous);
    for (const [id, { view }] of instances) {
      if (view.camera) cameras.set(id, view.camera.snapshot());
    }
    releaseViews();
    index = nextIndex;
    linkFilter = tokens = undefined;
    spec = next;
    state.selection = selection;
    focus = null;
    if (!selection) ui.inspect(index, null);
    populate();
    const previousPreset = state.preset;
    preset = presetFor(previousPreset);
    state.preset = preset?.id ?? null;
    const fallback = previousPreset !== state.preset;
    const offered = new Set(fallback ? [] : series.map(layer => layer.id));
    series = index.layers.filter(layer => offered.has(layer.id) || !preset?.activeLayers || preset.activeLayers.includes(layer.id));
    state.activeLayers = series.filter(layer => !offered.has(layer.id) || state.activeLayers.includes(layer.id)).map(layer => layer.id);
    startSearch();
    filterChanged(false);
    lastCamera = camera();
    const current = describe(selection);
    if (JSON.stringify(previous) !== JSON.stringify(current)) emit("select", { selection: current });
  }

  function point(event) {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function gesture() {
    const [a, b] = pointers.values();
    if (!b) return { ...a, distance: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(b.x - a.x, b.y - a.y) };
  }

  const themes = new MutationObserver(refreshTheme);
  const size = new ResizeObserver(() => {
    layoutChanged = true;
    schedule();
  });
  const intersection = new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    schedule();
  });

  function connect() {
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, point(event));
      moved = pointers.size > 1;
      instance.camera?.stop?.();
    }, { signal });
    canvas.addEventListener("pointermove", event => {
      const p = point(event);
      if (!pointers.has(event.pointerId)) {
        if (!pointers.size) {
          state.hover = atlasSelection(index, instance.pick(p.x, p.y));
          schedule();
        }
        return;
      }
      const before = gesture();
      if (!moved && Math.hypot(p.x - before.x, p.y - before.y) < 4) return;
      moved = true;
      pointers.set(event.pointerId, p);
      const after = gesture();
      if (before.distance) zoomBy(after.distance / before.distance, after.x, after.y);
      pan(after.x - before.x, after.y - before.y);
    }, { signal });
    canvas.addEventListener("pointerup", event => {
      if (!pointers.delete(event.pointerId) || moved) return;
      const p = point(event);
      select(instance.pick(p.x, p.y));
    }, { signal });
    canvas.addEventListener("lostpointercapture", event => pointers.delete(event.pointerId), { signal });
    canvas.addEventListener("pointerleave", () => { state.hover = null; schedule(); }, { signal });
    canvas.addEventListener("dblclick", () => {
      if (camera()?.zoom >= 7.5) reset();
      else if (focus) flyTo({ mode: "read", ...focus.anchor });
    }, { signal });
    canvas.addEventListener("wheel", event => {
      if (!instance.camera) return;
      event.preventDefault();
      const p = point(event);
      zoomBy(Math.exp(-event.deltaY * (event.deltaMode ? 0.045 : 0.002)), p.x, p.y);
    }, { signal, passive: false });
    canvas.addEventListener("keydown", event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const arrows = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
      if (Object.hasOwn(arrows, event.key)) {
        const [x, y] = arrows[event.key];
        if (camera()?.zoom > 1) pan(x, y);
        else {
          const i = focus ? focus.anchor.index - Math.sign(x + y) : 0;
          select({ unit: index.units[clamp(i, 0, index.units.length - 1)] });
        }
      } else if (event.key === "Enter") select(state.hover ?? instance.pick(width / 2, height / 2) ?? { unit: index.units[0] });
      else if (event.key === "Escape") select(null);
      else if (event.key === "0") reset();
      else if (event.key === "+" || event.key === "=") zoomBy(1.4);
      else if (event.key === "-") zoomBy(1 / 1.4);
      else return;
      event.preventDefault();
    }, { signal });

    for (let el = root; el; el = el.parentElement) {
      themes.observe(el, { attributes: true, attributeFilter: ["data-theme", "data-chart-theme", "data-font", "style", "class"] });
    }
    size.observe(canvas);
    if (root.hasAttribute("data-fill")) {
      size.observe(root);
      for (const child of root.children) size.observe(child);
    }
    intersection.observe(root.hasAttribute("data-fill") ? root : canvas.parentElement);
    document.addEventListener("visibilitychange", schedule, { signal });
    window.addEventListener("resize", schedule, { signal });
    reduced.addEventListener("change", schedule, { signal });
    scheme.addEventListener("change", refreshTheme, { signal });
    document.fonts.addEventListener("loadingdone", schedule, { signal });
  }

  const controller = {
    update, whenSettled, setLanguage, setView, setLayers, setSearch, setShowLinks, sweep, flyTo, zoomBy, reset, select,
    applyPreset(id, duration) { applyPreset(id, duration); },
    setLabel(next) {
      label = next;
      ui.setLabel(label ?? spec.title);
    },
    getState: () => ({ ...filters(), camera: camera(), selection: describe(state.selection), hover: describe(state.hover), progress: state.progress }),
    destroy() {
      if (signal.aborted) return;
      events.abort();
      for (const waiter of waiters) waiter.reject(signal.reason);
      waiters.clear();
      size.disconnect();
      themes.disconnect();
      intersection.disconnect();
      cancelAnimationFrame(raf);
      releaseViews();
      mounts.delete(root);
      root.removeAttribute("data-scrolling");
      root.replaceChildren();
    },
  };
  try {
    connect();
    ui.inspect(index, null);
    populate();
    applyPreset(options.preset ?? spec.presets?.[0]?.id, 0, false);
    lastCamera = camera();
    mounts.set(root, controller);
    return controller;
  } catch (error) {
    controller.destroy();
    throw error;
  }
}
