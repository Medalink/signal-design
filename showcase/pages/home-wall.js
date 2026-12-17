/**
 * Makes the wall's specimens that need a script run: a level, a countdown, a
 * feed. The heavy ones (a machine, ASCII art, a living table) start when their
 * tile scrolls near the screen and stop when it leaves. Chart.js never loads
 * here: the plot tile is Signal's SVG plot, not a chart.
 */
import { decorLevel, hotkeys, mountCountdown, mountFeed, mountJson, mountNet, toast } from "../../src/js/index.js";
import { mountVoicePreview } from "../voice-preview.js";
import { mountTableSort } from "../sort-demo.js";
import { mountToolbar } from "../toolbar-demo.js";
import { mountTreeDemo } from "../tree-demo.js";
import { DEPLOY_QUEUE, ME, messageHtml } from "../home-data.js";
import { markScrollers } from "./home-scrollers.js";

function whenVisible(el, start) {
  if (!el) return;
  let session;
  new IntersectionObserver((entries) => {
    if (!entries.at(-1).isIntersecting) {
      session?.abort();
      session = null;
    } else if (!session) {
      session = new AbortController();
      start(session.signal);
    }
  }, { rootMargin: "200px 0px" }).observe(el);
}

function mountSamples() {
  const traffic = document.querySelector(".wall-traffic");
  const updatePeriod = () => {
    const selected = traffic.querySelector(":checked");
    const { total, curve, end } = selected.dataset;
    traffic.querySelector(".sd-stat-value").textContent = total;
    const plot = traffic.querySelector(".sd-plot");
    plot.setAttribute("aria-label", `Requests over ${selected.value}, trending up`);
    plot.querySelector(".line").setAttribute("d", curve);
    plot.querySelector(".area").setAttribute("d", curve + "L400,100H0Z");
    plot.querySelector(".dot").setAttribute("cy", end);
  };
  updatePeriod();
  traffic.addEventListener("change", updatePeriod);

  const email = document.querySelector('.wall-tile[data-page="fields"] input[type="email"]');
  email.addEventListener("input", () => email.setAttribute("aria-invalid", String(!email.validity.valid)));

  const list = document.querySelector(".wall-tile .sd-tasklist");
  const updateTasks = () => {
    const total = list.querySelectorAll("input").length;
    const done = list.querySelectorAll("input:checked").length;
    list.querySelector(".sd-tasklist-count").textContent = `${done} of ${total}`;
    list.querySelector(".sd-progress").style.setProperty("--value", 100 * done / total);
  };
  updateTasks();
  list.addEventListener("change", updateTasks);

  const ack = document.querySelector(".wall-tile .sd-ack");
  const confirm = ack.querySelector("button");
  confirm.addEventListener("click", () => {
    const on = confirm.getAttribute("aria-pressed") !== "true";
    confirm.setAttribute("aria-pressed", String(on));
    ack.querySelector("i:nth-child(4)").toggleAttribute("data-on", on);
    ack.querySelector(".sd-ack-count").textContent = on ? "4 of 5" : "3 of 5";
  });

  const poll = document.querySelector(".wall-tile [data-sd-poll]");
  const options = [...poll.querySelectorAll(".sd-poll-option")];
  const counts = options.map((option) => Number(option.lastElementChild.textContent));
  const updateVotes = () => {
    const votes = options.map((option, i) => counts[i] + Number(option.getAttribute("aria-pressed") === "true"));
    const total = votes.reduce((sum, n) => sum + n, 0);
    options.forEach((option, i) => {
      option.lastElementChild.textContent = votes[i];
      option.style.setProperty("--share", 100 * votes[i] / total);
    });
  };
  updateVotes();
  poll.addEventListener("change", updateVotes);
}

function mountConversation() {
  const composer = document.querySelector(".wall-dock .sd-composer");
  const feed = composer.closest(".wall-tile-body").querySelector(".wall-feed");
  const input = composer.querySelector("textarea");
  composer.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const time = new Date().toTimeString().slice(0, 5);
    feed.insertAdjacentHTML("beforeend", messageHtml({ from: ME, time, text }));
    feed.scrollTop = feed.scrollHeight;
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  });

  const people = document.querySelector('.wall-tile[data-page="people"] .wall-list');
  people.addEventListener("click", (event) => {
    const person = event.target.closest(".sd-item");
    if (!person) return;
    people.querySelector("[aria-current]")?.removeAttribute("aria-current");
    person.setAttribute("aria-current", "true");
    person.removeAttribute("data-unread");
    person.querySelector(".sd-badge-count")?.remove();
  });
}

function mountProject() {
  const actions = document.querySelector(".wall-actions");
  const name = actions.querySelector('input[required]');
  const autosave = actions.querySelector('input[type="checkbox"]');
  const save = actions.querySelector("[data-wall-save]");
  const sync = actions.querySelector("[data-wall-sync]");
  const saved = (on) => save.setAttribute("aria-pressed", String(on));
  save.addEventListener("click", () => saved(save.getAttribute("aria-pressed") !== "true"));
  actions.addEventListener("submit", (event) => {
    if (event.submitter?.value === "create") {
      saved(autosave.checked);
      toast(`Created ${name.value.trim()}`, { tone: "success" });
    } else if (event.submitter?.value === "discard") {
      name.form.reset();
      saved(false);
      toast("Changes discarded");
    }
  });
  sync.addEventListener("click", () => {
    if (sync.getAttribute("aria-busy") === "true") return;
    sync.setAttribute("aria-busy", "true");
    setTimeout(() => {
      sync.removeAttribute("aria-busy");
      toast("Sync complete", { tone: "success" });
    }, 1600);
  });
}

function mountLevel() {
  const meter = document.querySelector("[data-wall-level]");
  const input = document.querySelector("[data-wall-level-input]");
  input?.addEventListener("input", () => {
    const level = Number(input.value) / 100;
    meter.style.setProperty("--level", level);
    meter.setAttribute("aria-valuenow", level.toFixed(2));
    meter.dataset.tone = level > 0.85 ? "warning" : "success";
  });
}

function mountJsonTile() {
  const root = document.querySelector("[data-wall-json]");
  if (root) mountJson(root, { service: "checkout", replicas: 3, healthy: true, regions: ["us-east", "eu-west"] }, { expandDepth: 1 });
}

function mountNetTile() {
  const root = document.querySelector("[data-wall-net]");
  if (root) mountNet(root, { layers: [3, 5, 2], seed: 7 });
}

function mountOwned() {
  const root = document.querySelector("[data-wall-owned]");
  if (!root) return;
  // React, Vue or Svelte would render this; here the script is the one writer.
  root.addEventListener("click", (event) => {
    const view = event.target.closest("[data-value]");
    if (view) for (const b of root.querySelectorAll("[data-value]")) b.setAttribute("aria-pressed", String(b === view));
    const toggle = event.target.closest("[data-wall-owned-toggle]");
    if (toggle) {
      const on = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(on));
      document.getElementById(toggle.getAttribute("aria-controls")).toggleAttribute("data-open", on);
    }
  });
}

function mountPredict() {
  const out = document.querySelector("[data-wall-predict-out]");
  const target = document.querySelector("[data-wall-predict]");
  let predictedAt;
  target?.addEventListener("sd:predict", ({ detail }) => {
    predictedAt = performance.now();
    out.textContent = `Predicted via ${detail.via}${detail.eta ? `, about ${Math.round(detail.eta)} ms out` : ""}`;
  });
  target?.addEventListener("click", () => {
    out.textContent = predictedAt == null ? "Activated without a prediction" : `Activated ${Math.round(performance.now() - predictedAt)} ms after prediction`;
    predictedAt = undefined;
  });
}

function mountCount() {
  const root = document.querySelector("[data-wall-countdown]");
  if (!root) return;
  const countdown = mountCountdown(root);
  let remainingMs = 5000;
  let startedAt = null;
  const set = (running) => {
    if (startedAt !== null) remainingMs = Math.max(0, remainingMs - (performance.now() - startedAt));
    startedAt = running ? performance.now() : null;
    countdown.set({ remainingMs, running });
  };
  root.addEventListener("sd:countdown", ({ detail }) => {
    root.querySelector('[data-wall-count="run"]').disabled = detail.running;
    root.querySelector('[data-wall-count="stop"]').disabled = !detail.running;
    if (detail.state === "complete") (remainingMs = 5000), (startedAt = null);
  });
  set(false);
  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-wall-count]");
    if (button) set(button.dataset.wallCount === "run");
  });
}

function mountFeedTile() {
  const root = document.getElementById("hs-live-feed-feed");
  if (!root) return;
  const above = document.querySelector("[data-wall-feed-above]");
  root.addEventListener("sd:feed", ({ detail }) => (above.textContent = `${detail.aboveCount} above`));
  const feed = mountFeed(root);
  hotkeys({ j: () => feed.move(1), k: () => feed.move(-1) }, { target: root });
  let order = 3;
  document.querySelector('[data-wall-feed="insert"]').addEventListener("click", () => {
    feed.beforeUpdate();
    const row = document.createElement("article");
    row.className = "sd-row";
    row.dataset.id = `activity-${++order}`;
    row.dataset.order = String(order);
    row.innerHTML = `<div class="sd-row-body"><p class="sd-row-title">Activity ${order} received</p></div>`;
    root.prepend(row);
    feed.afterUpdate();
  });
}

function mountMachineTile() {
  const figure = document.querySelector('.wall-tile[data-page="machine"] .sd-machine');
  const observer = new IntersectionObserver(async (entries) => {
    if (!entries.at(-1).isIntersecting) return;
    observer.disconnect();
    const { mountMachineDemo } = await import("../machine-demo.js");
    mountMachineDemo(figure, DEPLOY_QUEUE);
  }, { rootMargin: "200px 0px" });
  observer.observe(figure);
}

function mountAsciiTile() {
  const el = document.querySelector("[data-wall-ascii]");
  whenVisible(el, async (signal) => {
    const [{ mountAscii }, piece] = await Promise.all([import("../../src/js/ascii/index.js"), import("ascii-magic-art/pieces/spinning-torus.js")]);
    if (signal.aborted) return;
    const art = mountAscii(el, piece, { at: Number(el.dataset.at) });
    signal.addEventListener("abort", () => art.destroy());
  });
}

function mountLivingTableTile() {
  const root = document.querySelector(".wall-tile [data-sd-living-table]");
  whenVisible(root, async (signal) => {
    const { mountLivingTable } = await import("../../src/js/living-table.js");
    if (signal.aborted) return;
    const table = mountLivingTable(root);
    signal.addEventListener("abort", () => table.dispose());
    requestAnimationFrame(markScrollers);
  });
}

function mountVoiceTile() {
  const rows = [...document.querySelectorAll('.wall-tile[data-page="decor-voice"] [data-sd-decor]')];
  let pinned;
  for (const row of rows) {
    row.setAttribute("aria-pressed", "false");
    row.addEventListener("click", () => {
      pinned = pinned === row ? null : row;
      for (const other of rows) {
        other.setAttribute("aria-pressed", String(other === pinned));
        other.classList.toggle("bg-tone-2", other === pinned);
      }
    });
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  whenVisible(rows[0], (signal) => {
    const turn = 3.2;
    const start = performance.now();
    let frame = 0;
    const feed = (now) => {
      const t = (now - start) / 1000;
      const phase = t % turn;
      const who = Math.floor(t / turn) % rows.length;
      const syllable = Math.abs(Math.sin(t * 9 + Math.sin(t * 2.3) * 2));
      const speak = (row, level) => decorLevel(row, level, level * 0.55);
      if (phase > 0.2 && phase < turn - 0.4) speak(pinned ?? rows[who], 0.25 + 0.55 * syllable);
      if (!pinned && phase > 1.4 && phase < 1.65) speak(rows[(who + 1) % rows.length], 0.2 + 0.4 * syllable);
      frame = requestAnimationFrame(feed);
    };
    const play = () => {
      cancelAnimationFrame(frame);
      if (!reduced.matches) frame = requestAnimationFrame(feed);
    };
    reduced.addEventListener("change", play, { signal });
    signal.addEventListener("abort", () => cancelAnimationFrame(frame));
    play();
  });
}

/** The package marks its JS as side-effect free, so the home page calls this export instead of importing the module for its effects. */
export function mountWall() {
  mountSamples();
  mountProject();
  mountConversation();
  mountVoicePreview(document.querySelector('.wall-tile[data-page="voice"] .sd-voice'));
  mountToolbar(document.querySelector('.wall-tile[data-page="toolbar"] .sd-toolbar'));
  mountTreeDemo(document.querySelector('.wall-tile[data-page="tree"] [role="tree"]'));
  mountTableSort(document.querySelector('.wall-tile[data-page="stats"] .sd-table'));
  mountLevel();
  mountJsonTile();
  for (const root of document.querySelectorAll("[data-wall-atlas]")) {
    whenVisible(root, async (signal) => {
      const [{ mountAtlas }, { manuscript }] = await Promise.all([import("../../src/js/atlas.js"), import("./atlas-manuscript.js")]);
      if (signal.aborted) return;
      const atlas = mountAtlas(root, manuscript, { views: [root.dataset.wallAtlas] });
      signal.addEventListener("abort", () => atlas.destroy());
    });
  }
  mountNetTile();
  mountOwned();
  mountPredict();
  mountCount();
  mountFeedTile();
  mountMachineTile();
  mountAsciiTile();
  const space = document.querySelector("[data-wall-space]");
  whenVisible(space, async (signal) => {
    const { mountSpace } = await import("../../src/js/space/index.js");
    if (signal.aborted) return;
    const player = mountSpace(space);
    signal.addEventListener("abort", () => player.destroy());
  });
  mountLivingTableTile();
  mountVoiceTile();
}
