import { setAside } from "../shell.js";
import { icon } from "../icons.js";
import { openDialog } from "../dialog.js";
import { amount, clamp, expertName, field, fixed, missingBefore, piece, pressed, runDate } from "./format.js";
import { layout } from "./layout.js";
import { createScene } from "./scene.js";
import { createLesson } from "./lesson.js";
import { createHistory } from "./history.js";
import { prepareRun } from "./run.js";
import { inspector } from "./inspector.js";
import { timeline, slider } from "./timeline.js";
import { views } from "./views.js";
import { liveFeed } from "./live.js";
import { createActivity } from "./activity.js";

export function mountReplay(root, { browse, open, actions, dates, initial, live, activity }) {
  const ui = layout(root, actions);
  const { el, shell } = ui;
  const scope = new AbortController();
  const { signal } = scope;
  const scene = el("scene");
  const wide = matchMedia("(min-width: 75rem)");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const today = new Date().toLocaleDateString("sv-SE");
  let run, index = 0, layer = 17, rank = null, view = "model";
  let previewRank = null, playing = false, timer, started, looping = true;
  let session, pending, place = 0, advancing = false;
  let idle, idleLayer;

  const history = createHistory({ el, signal, select, browse, defaults: dates ?? { from: today, to: today }, activity });
  const dashboard = activity && createActivity({ el, signal, shell, activity, browse, select, showHistory });
  const strip = timeline(el, seek, signal);
  const presentation = views(el);
  const panel = inspector(el, {
    choose: selectRank, select,
    preview(i) {
      if (i != null && (playing || rank != null || !["model", "layer"].includes(view))) return;
      previewRank = i;
      draw();
    },
  });
  const lesson = createLesson({
    el, signal, onLayer: offset => selectLayer(layer + offset), onExpert: selectRank,
    onNextToken: () => seek(index + 1), onClose: () => followToken(false),
  });
  const feed = liveFeed({
    el, shell, live, signal, transport,
    begin() {
      pause();
      dashboard?.close();
      pending?.abort();
      shell.removeAttribute("aria-busy");
      el("status").hidden = true;
      if (!el("lesson").hidden) followToken(false, false);
      if (el("history").open) el("history").close();
      el("live").focus({ preventScroll: true });
    },
    onStop: () => {
      if (dashboard && !run && !signal.aborted) home();
    },
    wait,
    receive(data, first) {
      const next = prepareRun(data);
      const fromIdle = idle && idle.model.modelDesc === next.model.modelDesc && next.hasLayers;
      wait(null, true);
      session = { length: 1 };
      place = 0;
      present(next, first, next.tokens.at(-1).step, { continuing: !first, fromIdle });
    },
  });

  const stage = createScene(scene, {
    signal, onDrag: pause,
    onPick(hit) {
      if (hit.layer != null) {
        selectLayer(hit.layer);
        if (!idle) setView("layer");
      } else if (hit.rank != null) {
        selectRank(hit.rank);
        if (!wide.matches && !shell.hasAttribute("data-focus")) setAside(shell, true);
      }
    },
    onHover(hit, x, y) {
      const tip = el("hover");
      tip.hidden = !hit;
      panel.highlight(hit?.rank);
      if (!hit) return;
      if (idle) tip.replaceChildren("Layer " + (hit.layer + 1));
      else {
        const slice = run.tokens[index].layers[hit.layer ?? layer];
        const expert = slice.experts[hit.rank];
        const title = expert ? `${expertName(expert.id)} · ${amount(expert)}` : `Layer ${slice.layer + 1} · ${slice.kind}`;
        const value = expert ? `${hit.rank + 1} of ${slice.experts.length}` :
          slice.residNorm != null ? "Residual norm " + fixed(slice.residNorm) : slice.experts.length + " saved experts";
        tip.replaceChildren(title);
        if (!slice.missing) tip.append(field("span", value));
      }
      tip.style.left = clamp(x + 14, 2, scene.clientWidth - tip.offsetWidth - 2) + "px";
      tip.style.top = clamp(y - tip.offsetHeight - 12, 2, scene.clientHeight - tip.offsetHeight - 2) + "px";
    },
  });

  function wait(message, incoming = false) {
    const active = !!message;
    if (!active && el("wait").hidden) return;
    if (active && shell.hasAttribute("data-focus")) focusMode(false);
    presentation.waiting(message);
    const model = message?.snapshot?.model;
    if (model?.nLayer) {
      if (!idle || ["modelDesc", "nLayer", "nExpert", "dense"].some(k => model[k] !== idle.model[k])) {
        idle = prepareRun({ model });
        idleLayer = Math.min(17, model.nLayer - 1);
        stage.reset();
        draw();
      }
    } else {
      idle = undefined;
      if (!incoming) {
        stage.clear();
        if (!active && run) setView(view);
        else el("world").hidden = el("viewbar").hidden = true;
      }
    }
    el("wait").hidden = !active;
    if (shell.hasAttribute("data-waiting") === active) return;
    el("source").textContent = active ? live.label : run?.title ?? "Open history";
    shell.toggleAttribute("data-waiting", active);
    el("replay").scrollTop = 0;
    setAside(shell, !active && !!run && wide.matches);
  }

  function draw() {
    if (idle) {
      presentation.architecture(idle.model, idleLayer);
      stage.update({ run: idle, layer: idleLayer, view: "model", labels: el("labels").checked, reduce: true });
      return;
    }
    if (!run || view === "messages" || view === "stats") return;
    const { tokens } = run;
    const gap = missingBefore(tokens, index);
    const input = gap ? "Uncaptured" : index ? piece(tokens[index - 1].text) :
      tokens[0]?.step === run.firstStep ? "Prompt" : "Uncaptured";
    if (!el("lesson").hidden) {
      let start = index;
      while (start > 0 && index - start < 6 && !missingBefore(tokens, start)) start--;
      const preceding = tokens.slice(start, Math.max(0, index - 1));
      const prefix = (start > 0 && !gap ? "… " : "") + preceding.map(t => t.text).join("").trim();
      lesson.update({ model: run.model, layer, token: tokens[index], input, prefix, rank, hasNext: index + 1 < tokens.length });
      return;
    }
    stage.update({
      run, token: tokens[index], input, layer, rank: previewRank ?? rank, view, playing,
      started, duration: playing ? duration() : 0, labels: el("labels").checked,
      fibers: el("fibers").checked, reduce: el("reduce").checked,
    });
  }

  function followToken(active, restore = true) {
    if (active) {
      pause();
      feed.hold();
      if (shell.hasAttribute("data-focus")) focusMode(false);
    } else lesson.close();
    shell.toggleAttribute("data-follow", active);
    el("replay").scrollTop = 0;
    el("lesson").hidden = !active;
    el("follow").setAttribute("aria-expanded", String(active));
    requestAnimationFrame(strip.center);
    if (!restore) return;
    draw();
    const target = active ? el("lesson-steps").firstElementChild : el("follow");
    target.focus({ preventScroll: true });
  }

  function update() {
    const token = run.tokens[index];
    if (token) panel.update(token, layer, rank);
    panel.details(view, token);
    presentation.describe(view, token, layer, rank, index);
    draw();
  }

  function setView(next) {
    if (!run) return;
    const previous = view;
    view = run.views.includes(next) ? next : run.views[0];
    if (view === "messages" || view === "stats") stage.clear();
    presentation.select(view, run.tokens[index], layer);
    if (view === "stats" && previous !== view) el("statistics").scrollTop = 0;
    el("replay").scrollTop = 0;
    update();
  }

  function selectRank(next) {
    pause();
    feed.hold();
    previewRank = null;
    rank = rank === next ? null : next;
    update();
  }

  function selectLayer(next) {
    if (idle) {
      idleLayer = clamp(next, 0, idle.model.nLayer - 1);
      return draw();
    }
    if (!run?.hasLayers) return;
    pause();
    previewRank = null;
    const chosen = clamp(next, 0, run.model.nLayer - 1);
    if (chosen !== layer) rank = null;
    layer = chosen;
    setView(view === "model" ? "model" : "layer");
  }

  function focusRecordedLayer() {
    const rows = run.tokens[index].layers;
    if (rows[layer].missing) layer = Math.max(0, rows.findIndex(row => !row.missing));
  }

  function showToken(i) {
    previewRank = null;
    if (i !== index) rank = null;
    index = clamp(i, 0, run.tokens.length - 1);
    if (run.windows && run.hasLayers) focusRecordedLayer();
    strip.update(index);
    if (view === "layer") presentation.select(view, run.tokens[index], layer);
    update();
  }

  function seek(next) {
    if (!run?.tokens.length) return;
    pause();
    feed.hold();
    showToken(next);
  }

  function transport() {
    const play = el("play");
    const running = feed.active ? !feed.paused : playing;
    const action = feed.active ? running ? "Pause live" : "Resume live" : playing ? "Pause" : "Play";
    play.innerHTML = icon(running ? "pause" : "play");
    play.setAttribute("aria-label", action);
    play.dataset.sdTip = action + " (Space)";
    const auto = el("queue").querySelector("[data-auto]");
    if (auto) auto.textContent = playing ? "Pause" : "Play · 5s";
    draw();
  }

  function pause() {
    clearTimeout(timer);
    if (advancing) {
      pending?.abort();
      advancing = false;
      shell.removeAttribute("aria-busy");
    }
    if (!playing) return;
    playing = false;
    transport();
  }

  function duration() {
    if (!run.tokens.length) return 5000;
    const rate = Number(el("speed").value);
    return rate ? 1000 / rate : run.tokens[index].stepMs;
  }

  function schedule() {
    timer = setTimeout(advance, Math.max(0, started + duration() - performance.now()));
  }

  function advance() {
    if (!playing) return;
    started += duration();
    if (index + 1 < run.tokens.length) showToken(index + 1);
    else if (session.length > 1 && (place + 1 < session.length || looping)) {
      load((place + 1) % session.length, { play: true });
      return;
    } else if (looping && run.tokens.length) showToken(0);
    else return pause();
    schedule();
  }

  function togglePlay() {
    if (feed.active) return feed.hold(!feed.paused);
    if (playing) return pause();
    if (!run || shell.hasAttribute("aria-busy") || (!run.tokens.length && session.length === 1)) return;
    if (!el("lesson").hidden) followToken(false, false);
    if (index + 1 >= run.tokens.length && place === session.length - 1) {
      if (session.length > 1) return load(0, { play: true });
      showToken(0);
    }
    playing = true;
    started = performance.now();
    transport();
    schedule();
  }

  function queuePosition(unit) {
    const current = String(place + 1);
    if (session.length < 10) return current;
    const input = field("input", null, "rp-jump");
    input.type = "number";
    input.inputMode = "numeric";
    input.enterKeyHint = "go";
    input.value = current;
    input.min = "1";
    input.max = String(session.length);
    input.style.setProperty("--digits", String(input.max.length));
    input.setAttribute("aria-label", unit === "turns" ? "Turn number" : unit === "requests" ? "Request number" : "Run number");
    input.onfocus = () => {
      pause();
      input.select();
    };
    input.onkeydown = event => {
      if (event.key === "Escape") input.value = current;
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        input.blur();
      }
    };
    input.onblur = () => {
      const target = input.valueAsNumber - 1;
      input.value = current;
      if (input.isConnected && Number.isInteger(target) && target >= 0 && target < session.length && target !== place) load(target);
    };
    return input;
  }

  function queueControl() {
    const queue = el("queue");
    queue.replaceChildren();
    queue.hidden = session.length <= 1;
    if (queue.hidden) return;
    const previous = field("button", null, "sd-btn sd-btn-ghost sd-btn-icon");
    const next = previous.cloneNode();
    const unit = session.unit === "turns" ? "turns" : session.unit === "requests" ? "requests" : "runs";
    const label = field("span", [run.date && runDate(run.date), run.time].filter(Boolean).join(", "), "rp-run-title");
    for (const [btn, sign] of [[previous, -1], [next, 1]]) {
      btn.innerHTML = icon(sign === -1 ? "chevron-left" : "chevron-right");
      btn.setAttribute("aria-label", (sign === -1 ? "Previous " : "Next ") + unit.slice(0, -1));
      btn.disabled = place + sign < 0 || place + sign >= session.length;
      btn.onclick = () => load(place + sign);
    }
    if (!run.tokens.length) {
      const auto = field("button", "Play · 5s", "sd-btn sd-btn-ghost");
      auto.dataset.auto = "";
      auto.dataset.sdTip = "Show each " + unit.slice(0, -1) + " for five seconds";
      auto.onclick = togglePlay;
      queue.append(auto);
    }
    queue.append(label);
    const group = activity ? field("div", null, "rp-run-numbers") : queue;
    group.append(previous, queuePosition(unit), ` / ${session.length} ${unit}`, next);
    if (activity) {
      queue.append(group);
      const range = field("input", null, "rp-run-range");
      range.type = "range";
      range.min = "1";
      range.max = String(session.length);
      range.value = String(place + 1);
      range.setAttribute("aria-label", "Scrub through " + unit);
      range.oninput = () => {
        pause();
        label.textContent = unit.slice(0, -1) + " " + range.value + " / " + range.max;
      };
      range.onchange = async () => {
        const success = await load(range.valueAsNumber - 1);
        if (!success) {
          range.value = String(place + 1);
          label.textContent = [run.date && runDate(run.date), run.time].filter(Boolean).join(", ");
        }
        if (queue.contains(document.activeElement) || document.activeElement === document.body) queue.querySelector("input[type=range]")?.focus({ preventScroll: true });
      };
      queue.append(range);
    }
  }

  function present(next, first, start, { continuing, fromIdle, previewLayer } = {}) {
    if (!el("lesson").hidden) followToken(false, false);
    const keepStats = view === "stats" && feed.active && next.views.includes("stats");
    const requested = fromIdle || (!keepStats && (first || (!run?.hasLayers && next.hasLayers))) ? "model" : view;
    if (!run) empty(false);
    if (!continuing && !fromIdle) stage.clear();
    run = next;
    rank = previewRank = null;
    index = Math.max(0, run.tokens.findIndex(token => token.step === start));
    const chosen = previewLayer ?? (fromIdle ? idleLayer : first && run.hasLayers ? 17 : layer);
    layer = clamp(chosen, 0, Math.max(0, run.model.nLayer - 1));
    if (run.hasLayers && previewLayer == null) focusRecordedLayer();
    if ((!run.tokens.length || !run.hasLayers) && shell.hasAttribute("data-focus")) focusMode(false);
    shell.toggleAttribute("data-empty", !run.tokens.length);
    presentation.set(run);
    panel.set(run, continuing);
    queueControl();
    strip.set(run, index);
    if (run.tokens.length) strip.update(index);
    if (!continuing && !fromIdle) stage.reset();
    setView(requested);
  }

  async function load(position, { selection, play = false, start } = {}) {
    if (signal.aborted) return false;
    feed.stop();
    pause();
    pending?.abort();
    pending = new AbortController();
    const request = pending.signal;
    advancing = playing = play;
    shell.setAttribute("aria-busy", "true");
    el("status").hidden = true;
    history.report("");
    try {
      const queue = selection ? await open(selection, request) : session;
      if (request.aborted) return false;
      if (selection && queue?.start != null) position = queue.start;
      if (!queue?.length || position < 0 || position >= queue.length) throw new Error("No saved run matches this selection.");
      const data = await queue.at(position, request);
      if (request.aborted) return false;
      const next = prepareRun(data);
      session = queue;
      place = position;
      advancing = false;
      if (selection) {
        dashboard?.close();
        el("history").close();
        if (!wide.matches) setAside(shell, false);
      }
      started = performance.now();
      present(next, !!selection, start, { previewLayer: selection?.previewLayer });
      transport();
      if (playing) schedule();
      return true;
    } catch (error) {
      if (request.aborted) return false;
      advancing = playing = false;
      if (el("history").open) history.report(error.message);
      else {
        el("status").textContent = error.message;
        el("status").hidden = false;
      }
      transport();
      return false;
    } finally {
      if (!request.aborted) shell.removeAttribute("aria-busy");
    }
  }

  function select(selection, start) {
    return load(0, { selection, start });
  }

  function focusMode(active) {
    if (active && (!run?.tokens.length || view === "messages" || view === "stats")) return;
    if (active && !el("lesson").hidden) followToken(false);
    shell.toggleAttribute("data-focus", active);
    pressed(el("cinema"), active);
    if (!wide.matches) setAside(shell, false);
    (active ? el("exit") : el("cinema")).focus({ preventScroll: true });
  }

  function keydown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && event.key !== "+")) return;
    if (!root.contains(event.target) || document.querySelector("dialog[open]") || event.target.closest("select, input, textarea, [contenteditable]")) return;
    const focused = shell.hasAttribute("data-focus");
    const onDiagram = event.target === scene;
    const key = event.key.toLowerCase();
    if (!el("wait").hidden) {
      if (!idle || !onDiagram) return;
      if (key === "arrowleft" || key === "arrowright") {
        selectLayer(idleLayer + (key === "arrowleft" ? -1 : 1));
        event.preventDefault();
        return;
      }
      if (!["r", "+", "=", "-"].includes(key)) return;
    } else if (!run) return;
    if (key === "escape") {
      if (focused) focusMode(false);
      else if (!el("lesson").hidden && (wide.matches || !shell.dataset.aside)) followToken(false);
      else if (view !== run.views[0] && (wide.matches || !shell.dataset.aside)) setView(run.views[0]);
      else return;
    } else if (key === " " && !event.target.closest("button, a") && el("lesson").hidden) togglePlay();
    else if (key === "arrowleft" || key === "arrowright") {
      const step = key === "arrowleft" ? -1 : 1;
      if (onDiagram && ["model", "layer"].includes(view)) selectLayer(layer + step);
      else if (run.tokens.length) {
        seek(index + step);
        if (strip.strip.contains(event.target)) strip.active().focus({ preventScroll: true });
      } else if (place + step >= 0 && place + step < session.length) load(place + step);
      else return;
    } else if (key === "enter" && onDiagram && run.hasLayers) setView("layer");
    else if (key === "r") stage.reset();
    else if (key === "f") focusMode(!focused);
    else if (key === "+" || key === "=") stage.changeZoom(1.18);
    else if (key === "-") stage.changeZoom(1 / 1.18);
    else return;
    event.preventDefault();
  }

  slider(el("bars"), () => run.model.nLayer, () => layer, selectLayer);
  for (const button of el("views").children) button.onclick = () => {
    if (!el("lesson").hidden) followToken(false, false);
    setView(button.dataset.view);
  };
  for (const id of ["reduce", "labels", "fibers"]) el(id).onchange = draw;
  function showHistory(mode) {
    pause();
    history.open(typeof mode === "string" ? mode : undefined);
  }

  function home() {
    pause();
    pending?.abort();
    shell.removeAttribute("aria-busy");
    if (shell.hasAttribute("data-focus")) focusMode(false);
    if (!el("lesson").hidden) followToken(false, false);
    feed.stop();
    run = session = undefined;
    stage.clear();
    empty(true);
    el("status").hidden = true;
    el("replay").scrollTop = 0;
    return dashboard.open();
  }
  root.addEventListener("click", event => {
    const opener = event.target.closest("[data-replay], [data-sd-open]");
    if (!opener) return;
    pause();
    const action = opener.dataset.replay;
    if (action === "history" || opener.dataset.sdOpen === el("history").id) showHistory();
    if (action === "settings") openDialog(el("settings"));
    if (action === "home") {
      event.preventDefault();
      if (dashboard) return home();
      if (!el("lesson").hidden) followToken(false, false);
      if (el("wait").hidden) setView("model");
      stage.reset();
    }
  }, { signal });
  el("play").onclick = togglePlay;
  el("back").onclick = () => seek(index - 1);
  el("forward").onclick = () => seek(index + 1);
  el("loop").onclick = () => pressed(el("loop"), looping = !looping);
  el("speed").onchange = () => {
    if (!playing) return;
    clearTimeout(timer);
    started = performance.now();
    draw();
    schedule();
  };
  el("prev-layer").onclick = () => selectLayer(layer - 1);
  el("idle-prev").onclick = () => selectLayer(idleLayer - 1);
  el("idle-next").onclick = () => selectLayer(idleLayer + 1);
  el("next-layer").onclick = () => selectLayer(layer + 1);
  el("layer").onclick = () => {
    if (!el("lesson").hidden) followToken(false, false);
    setView("layer");
    if (!wide.matches) setAside(shell, false);
  };
  el("follow").onclick = () => followToken(true);
  el("cinema").onclick = () => focusMode(true);
  el("exit").onclick = () => focusMode(false);
  el("fit").onclick = stage.reset;
  el("less").onclick = () => stage.changeZoom(1 / 1.18);
  el("more").onclick = () => stage.changeZoom(1.18);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }, { signal });
  document.addEventListener("keydown", keydown, { signal });
  wide.addEventListener("change", () => setAside(shell, !!run && wide.matches && !shell.hasAttribute("data-waiting")), { signal });
  el("reduce").checked = motion.matches;
  motion.addEventListener("change", () => {
    el("reduce").checked = motion.matches;
    draw();
  }, { signal });

  function empty(active) {
    for (const name of ["viewbar", "world", "views", "inspect"]) el(name).hidden = active;
    if (active) {
      shell.dataset.empty = "";
      el("hardware").textContent = "Open history to choose a run.";
      el("transcript").hidden = false;
      const choose = field("button", "Open history", "sd-btn sd-btn-primary");
      choose.onclick = showHistory;
      el("transcript").replaceChildren(choose);
      setAside(shell, false);
    } else setAside(shell, wide.matches);
  }
  empty(true);
  const ready = initial ? select(initial, initial.step) : dashboard ? home() : Promise.resolve(false);
  if (!initial && !dashboard) showHistory();
  return {
    ready, select, pause() { pause(); feed.hold(); }, showHistory,
    refresh() { return el("history").open ? history.refresh() : dashboard?.refresh(); },
    destroy() {
      pause();
      pending?.abort();
      scope.abort();
      ui.destroy();
    },
  };
}
