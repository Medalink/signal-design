import { createChart } from "../../src/js/charts/index.js";
import { flashGlow } from "../../src/js/glow.js";
import { mountMachine } from "../../src/js/machine.js";
import { mountRain } from "../../src/js/rain.js";
import { mountCoverage } from "./coverage.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const find = (selector) => document.querySelector(selector);

function seeded(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function whenNear(element, start) {
  const watcher = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    start();
  }, { rootMargin: "400px 0px" });
  watcher.observe(element);
}

function every(element, milliseconds, step) {
  let onScreen = false;
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
  }).observe(element);
  setInterval(() => {
    if (onScreen && !document.hidden && !still.matches) step();
  }, milliseconds);
}

const AREAS = [
  { name: "Classrooms, north", radios: 8, devices: 248, busy: 0.55 },
  { name: "Classrooms, south", radios: 5, devices: 155, busy: 0.5 },
  { name: "Library", radios: 3, devices: 72, busy: 0.3 },
  { name: "Cafeteria", radios: 2, devices: 310, busy: 0.95 },
  { name: "Gym", radios: 4, devices: 415, busy: 0.85 },
];
const BAND_SHARE = new Map([["2.4", 0.35], ["5", 1], ["6", 0.7]]);

function wireless() {
  const readout = { accessPoint: find("#roam-ap"), channel: find("#roam-channel"), signal: find("#roam-signal") };
  const coverage = mountCoverage(find("#coverage"), ({ accessPoint, channel, signal }) => {
    const text = { accessPoint: "Access point " + accessPoint, channel: "Channel " + channel, signal: signal + " dBm" };
    for (const [key, node] of Object.entries(readout)) if (node.textContent !== text[key]) node.textContent = text[key];
  });

  const random = seeded(22);
  const figure = find("#channels");
  const bands = [...BAND_SHARE.keys()];
  const off = (band, index) => band === "2.4" && index % 2 === 1;
  const radiosOn = (band) => AREAS.reduce((total, area) => total + Array.from({ length: area.radios }, (_, index) => !off(band, index)).filter(Boolean).length, 0);
  const total = AREAS.reduce((sum, area) => sum + area.radios, 0);
  figure.querySelector(".sd-heatgrid-board").innerHTML =
    '<div class="sd-heatgrid-cols" role="row"><span class="sd-heatgrid-corner" role="columnheader">Area</span>' +
    bands.map((band) => `<span class="sd-heatgrid-col" role="columnheader"><b>${band} GHz</b><span class="sd-heatgrid-load"><b>${radiosOn(band)}</b> / ${total}</span></span>`).join("") +
    '<span class="sd-heatgrid-corner" role="columnheader">Devices</span></div>' +
    AREAS.map((area) =>
      `<div class="sd-heatgrid-row" role="row"><span class="sd-heatgrid-name" role="rowheader"><b>${area.name}</b><span>${area.radios} access points</span></span>` +
      bands.map((band) =>
        `<div class="sd-heatgrid-cell" role="cell" data-label="${band} GHz" data-band="${band}">` +
        Array.from({ length: area.radios }, (_, index) =>
          off(band, index)
            ? '<i class="sd-heatgrid-unit" data-status="queued"></i>'
            : `<i class="sd-heatgrid-unit" data-status="running" data-busy="${(area.busy * BAND_SHARE.get(band)).toFixed(2)}" style="--v: ${Math.min(1, 0.15 + area.busy * BAND_SHARE.get(band) * (0.7 + random() * 0.5)).toFixed(2)}"></i>`,
        ).join("") + "</div>",
      ).join("") +
      `<div class="sd-heatgrid-end" role="cell"><b>${area.devices}</b><span>devices</span></div></div>`,
    ).join("");

  function light(band) {
    figure.toggleAttribute("data-lit", true);
    for (const unit of figure.querySelectorAll(".sd-heatgrid-unit")) unit.toggleAttribute("data-lit", unit.parentElement.dataset.band === band);
  }
  light("5");
  for (const button of document.querySelectorAll("#band button")) {
    button.addEventListener("click", () => {
      for (const other of document.querySelectorAll("#band button")) other.setAttribute("aria-pressed", String(other === button));
      coverage.setBand(button.dataset.band);
      light(button.dataset.band);
    });
  }
  every(figure, 2400, () => {
    for (const unit of figure.querySelectorAll("[data-busy]")) {
      unit.style.setProperty("--v", Math.min(1, 0.15 + Number(unit.dataset.busy) * (0.7 + random() * 0.5)).toFixed(2));
    }
  });
}

const TRAFFIC = {
  seed: 11,
  size: [40, 14],
  clock: { period: 40 },
  nodes: [
    { id: "buildings", kind: "source", at: [1, 2], size: [5, 8], agents: 3, every: [2.5, 5], to: "access", label: "3 buildings", labelSide: "top-start" },
    {
      id: "access", kind: "box", at: [9, 3], size: [4, 6], capacity: 2, hold: [0.8, 1.6], label: "access", meta: "each floor",
      out: { pass: { to: "core", weight: 12 }, fail: { to: "buildings", weight: 1, status: "failed" } },
    },
    { id: "core", kind: "press", at: [16, 3], size: [5, 6], hold: [0.3, 0.6], label: "core pair", meta: "either carries all", note: "{done} forwarded", out: "uplink" },
    { id: "uplink", kind: "line", at: [24, 5], size: [15, 2], label: "uplink", labelSide: "top-start", note: "waiting", notes: { done: "clean", failed: "dropping" } },
    {
      id: "firewall", kind: "scan", at: [27, 10], size: [12, 3], queue: "latest", judge: true, hold: [1.5, 2.5], label: "firewall", meta: "inspects each flow", labelSide: "top-start",
      out: { pass: { weight: 9, status: "done" }, fail: { weight: 1, status: "failed" } },
    },
  ],
  wires: [
    { from: "buildings", to: "access" },
    { from: "access", to: "core" },
    { from: "core", to: "uplink" },
    { from: "uplink", to: "firewall", start: [25, 6], via: [[25, 11.5]] },
    { from: "access", to: "buildings", start: [11, 3], via: [[11, 1], [3.5, 1]], end: [3.5, 2], dashed: true },
  ],
};

function design() {
  const figure = find("#packets");
  whenNear(figure, () => mountMachine(figure, TRAFFIC, { minScale: innerWidth < 880 ? 1 : 0.5 }));
}

const BENCH = [
  { name: "idf-1-sw1", role: "switch", state: "configured", fact: "48 ports", load: 100, tone: "success" },
  { name: "idf-1-sw2", role: "switch", state: "loading", fact: "48 ports", load: 62, tone: "pending", moving: true },
  { name: "idf-2-sw1", role: "switch", state: "next", fact: "24 ports", load: 0 },
  { name: "ap-029", role: "access point", state: "online", fact: "ceiling, room 112", load: 100, tone: "success" },
  { name: "ap-030", role: "access point", state: "joining", fact: "ceiling, room 114", load: 35, tone: "pending", moving: true },
  { name: "host-1", role: "server", state: "racked", fact: "restore at 2 p.m.", load: 0 },
];

function hostTile({ name, role, state, fact, load, tone, moving }) {
  return `<div class="sd-host"${moving ? ' data-moving=""' : ""}>` +
    `<span class="sd-host-head"><span class="sd-dot"${tone ? ` data-tone="${tone}"` : ""}></span><b class="sd-host-name">${name}</b><span class="sd-host-role">${role}</span></span>` +
    `<span class="sd-host-line"><span class="sd-badge">${state}</span><span>${fact}</span></span>` +
    `<span class="sd-host-load" style="--v: ${load}%"></span></div>`;
}

function hardware() {
  const bench = find("#bench");
  bench.innerHTML = BENCH.map(hostTile).join("");
  const online = find("#ap-online");
  let count = 29;
  every(bench, 1600, () => {
    count = count >= 48 ? 29 : count + 1;
    online.style.setProperty("--sd-sweep", (count / 48).toFixed(3));
    online.querySelector("b").textContent = count + " of 48";
    for (const bar of bench.querySelectorAll("[data-moving] .sd-host-load")) {
      const next = (parseFloat(bar.style.getPropertyValue("--v")) + 7) % 100;
      bar.style.setProperty("--v", next + "%");
    }
  });
}

function operations() {
  const figure = find("#change");
  const jobs = [...figure.querySelectorAll(".sd-flow-job")];
  const stages = [...figure.querySelectorAll(".sd-flow-stage")];
  const arcs = figure.querySelector(".sd-arcs");
  const state = find("#change-state");
  const rain = mountRain(find("#works"), { playing: false });
  let current = still.matches ? 4 : 0;
  let elapsed = still.matches ? 1.3 : 0;
  let resting = 0;

  function paint() {
    jobs.forEach((job, index) => {
      const share = index === current ? Math.min(1, elapsed / Number(job.dataset.seconds)) : 0;
      const status = index < current ? "done" : index === current ? "running" : "queued";
      job.dataset.status = status;
      job.style.setProperty("--value", String(Math.round(share * 100)));
      job.lastElementChild.textContent = status === "done" ? job.dataset.result : status === "running" ? Math.round(share * 100) + "%" : "queued";
    });
    let running = "";
    for (const stage of stages) {
      const own = [...stage.querySelectorAll(".sd-flow-job")];
      const done = own.filter((job) => job.dataset.status === "done").length;
      const active = own.find((job) => job.dataset.status === "running");
      const head = stage.querySelector(".sd-flow-stage-head");
      stage.dataset.status = done === own.length ? "done" : active || done ? "running" : "queued";
      head.style.setProperty("--value", String(Math.round(((done + (active ? Number(active.style.getPropertyValue("--value")) / 100 : 0)) / own.length) * 100)));
      head.lastElementChild.textContent = done + "/" + own.length;
      if (stage.dataset.status === "running") running = head.querySelector("b").textContent;
    }
    const finished = current >= jobs.length;
    arcs.dataset.state = finished ? "done" : "work";
    state.textContent = finished ? "Finished: 46 of 46 switches on the new firmware" : "Now: " + running;
  }

  paint();
  every(figure, 100, () => {
    rain.play();
    if (current >= jobs.length) {
      resting += 0.1;
      if (resting < 5) return;
      current = 0;
      elapsed = 0;
      resting = 0;
    }
    elapsed += 0.1;
    if (elapsed >= Number(jobs[current].dataset.seconds)) {
      current++;
      elapsed = 0;
    }
    paint();
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) rain.pause();
  }).observe(figure);
}

const WATCHED = [
  { name: "core-1", role: "core switch", state: "up", fact: "41 days", load: 38 },
  { name: "core-2", role: "core switch", state: "up", fact: "41 days", load: 31 },
  { name: "fw-1", role: "firewall", state: "up", fact: "1.2 Gb/s", load: 54 },
  { name: "dist-a", role: "wing A", state: "up", fact: "2 uplinks", load: 22, alerting: true },
  { name: "wlc-1", role: "wireless", state: "up", fact: "74 access points", load: 46 },
  { name: "ups-mdf", role: "battery", state: "on mains", fact: "94% charged", load: 94 },
];

function monitoring() {
  const board = find("#watch");
  board.innerHTML = WATCHED.map((host) => hostTile({ ...host, tone: "success" })).join("");
  const tile = board.children[WATCHED.findIndex((host) => host.alerting)];
  tile.insertAdjacentHTML("beforeend", '<span class="sd-glow" aria-hidden="true" data-tone="warning" data-sd-glow="hover"></span>');
  const note = document.createElement("span");
  note.className = "sd-host-note";
  note.textContent = "Uplink to core-1 is losing 4% of packets";
  const blast = find("#blast");
  const open = find("#open-alerts");
  let alerting = false;

  function setAlert(next) {
    alerting = next;
    tile.toggleAttribute("data-alert", next);
    if (next) tile.dataset.tone = "warning";
    else delete tile.dataset.tone;
    tile.querySelector(".sd-dot").dataset.tone = next ? "warning" : "success";
    tile.querySelector(".sd-badge").textContent = next ? "degraded" : "up";
    tile.querySelector(".sd-host-line span:nth-child(2)").textContent = next ? "1 of 2 uplinks clean" : "2 uplinks";
    if (next) tile.querySelector(".sd-host-line").after(note);
    else note.remove();
    blast.hidden = !next;
    blast.textContent = next ? "Affected: wing A. 14 switches and 22 access points reach the core through this link. Traffic has moved to the second uplink." : "";
    open.textContent = next ? "1" : "0";
    if (next) flashGlow(tile);
  }
  setAlert(still.matches);

  const figure = find("#uplink");
  const random = seeded(7);
  const noise = (amount) => (random() - 0.5) * 2 * amount;
  let chart = null;
  let down = 4200;
  let up = 1600;
  let tick = Math.floor(Date.now() / 10_000) * 10_000;
  whenNear(figure, () => {
    const series = { down: [], up: [], latency: [], low: [], high: [] };
    for (let x = tick - 30 * 60_000; x <= tick; x += 10_000) {
      const phase = (x - tick) / 1_800_000 + 1;
      down += noise(220) + (4400 - down) * 0.06;
      up += noise(110) + (1700 - up) * 0.06;
      const latency = 4.2 + Math.sin(phase * 6) * 0.7 + noise(0.5);
      const jitter = 0.5 + random();
      series.down.push({ x, y: Math.max(0, down + Math.sin(phase * 8) * 500) });
      series.up.push({ x, y: Math.max(0, up) });
      series.latency.push({ x, y: +latency.toFixed(2) });
      series.low.push({ x, y: +(latency - jitter).toFixed(2) });
      series.high.push({ x, y: +(latency + jitter).toFixed(2) });
    }
    chart = createChart(figure.querySelector("canvas"), {
      preset: "core",
      bucketSeconds: 10,
      live: 2,
      window: 30 * 60_000,
      envelope: 60,
      series: [
        { label: "Core ↓", data: series.down },
        { label: "Core ↑", data: series.up },
        { label: "Core → wing A RTT", unit: " ms", data: series.latency, min: series.low, max: series.high },
      ],
    });
  });

  let beat = 0;
  every(figure, 2000, () => {
    beat = (beat + 1) % 9;
    if (beat === 4) setAlert(true);
    if (beat === 0) setAlert(false);
    tick += 10_000;
    down = Math.max(0, down + noise(300) + ((alerting ? 2600 : 4400) - down) * 0.2);
    up = Math.max(0, up + noise(150) + (1700 - up) * 0.08);
    const latency = (alerting ? 11 : 4.2) + noise(alerting ? 3 : 0.6);
    const spread = alerting ? 4 : 0.8;
    chart?.append({
      "Core ↓": [{ x: tick, y: down }],
      "Core ↑": [{ x: tick, y: up }],
      "Core → wing A RTT": [{ x: tick, y: +latency.toFixed(2), min: +(latency - spread).toFixed(2), max: +(latency + spread).toFixed(2) }],
    });
  });
}

const PORTS = [
  { jack: "214-A", room: "Room 214", switch: "idf-2-sw3", port: "Gi1/0/14", network: "Students", device: "Access point ap-214", up: true },
  { jack: "214-B", room: "Room 214", switch: "idf-2-sw3", port: "Gi1/0/15", network: "Staff", device: "Teacher desk phone", up: true },
  { jack: "214-C", room: "Room 214", switch: "idf-2-sw3", port: "Gi1/0/16", network: "Printers", device: "Laser printer", up: false },
  { jack: "118-A", room: "Room 118", switch: "idf-1-sw2", port: "Gi1/0/3", network: "Students", device: "Access point ap-118", up: true },
  { jack: "118-B", room: "Room 118", switch: "idf-1-sw2", port: "Gi1/0/4", network: "Staff", device: "Smart board", up: true },
  { jack: "GYM-2", room: "Gym", switch: "idf-3-sw1", port: "Gi1/0/22", network: "Building systems", device: "Scoreboard controller", up: true },
  { jack: "LIB-5", room: "Library", switch: "idf-2-sw1", port: "Gi1/0/9", network: "Printers", device: "Laser printer", up: true },
  { jack: "OFF-1", room: "Main office", switch: "mdf-sw1", port: "Gi1/0/2", network: "Staff", device: "Front desk phone", up: true },
];
const SEARCHES = ["Room 214", "printer", "idf-1-sw2", "gym"];

function software() {
  const query = find("#finder-query");
  const rows = find("#finder-rows");
  const count = find("#finder-count");
  const facts = find("#finder-facts");
  const jack = find("#finder-jack");
  const restart = find("#finder-bounce");
  const restarted = find("#finder-bounced");
  const cell = (text) => Object.assign(document.createElement("td"), { textContent: text });
  let first = null;

  function search() {
    const words = query.value.trim().toLowerCase();
    const matches = PORTS.filter((port) => Object.values(port).join(" ").toLowerCase().includes(words));
    rows.replaceChildren(...matches.map((port) => {
      const row = document.createElement("tr");
      const link = cell("");
      link.innerHTML = `<span class="sd-status" data-tone="${port.up ? "success" : "danger"}">${port.up ? "Up" : "Down"}</span>`;
      row.append(cell(port.room + " · " + port.jack), cell(port.switch), cell(port.port), cell(port.network), cell(port.device), link);
      return row;
    }));
    count.textContent = matches.length === 1 ? "1 port" : matches.length + " ports";
    first = matches[0] ?? null;
    restart.disabled = !first;
    restarted.textContent = "";
    jack.textContent = first ? first.room + " · " + first.jack : "No port matches";
    facts.replaceChildren(...(first ? [["Switch", first.switch], ["Port", first.port], ["Network", first.network], ["Plugged in", first.device], ["Link", first.up ? "Up" : "Down"]] : []).flatMap(([term, value]) => [
      Object.assign(document.createElement("dt"), { textContent: term }),
      Object.assign(document.createElement("dd"), { textContent: value }),
    ]));
  }

  restart.addEventListener("click", () => {
    restarted.textContent = first.port + " on " + first.switch + " would restart here. This is a demo, nothing was sent.";
  });
  query.addEventListener("input", search);

  let touched = still.matches;
  for (const type of ["pointerdown", "keydown", "focusin"]) {
    find("#software .stage").addEventListener(type, () => (touched = true), { once: true });
  }
  let turn = 0;
  let typed = SEARCHES[0].length;
  let hold = 0;
  query.value = SEARCHES[0];
  search();
  every(query, 140, () => {
    if (touched) return;
    if (typed >= SEARCHES[turn].length) {
      if (++hold < 22) return;
      hold = 0;
      typed = 0;
      turn = (turn + 1) % SEARCHES.length;
    }
    typed++;
    query.value = SEARCHES[turn].slice(0, typed);
    search();
  });
}

function arrivals() {
  if (still.matches) return;
  const watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      watcher.unobserve(entry.target);
      entry.target.classList.add("arrive");
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  for (const part of document.querySelectorAll(".case-head, .stage > *:not(canvas), .erate")) {
    if (part.getBoundingClientRect().top > innerHeight) watcher.observe(part);
  }
}

export function mountScenes() {
  wireless();
  design();
  hardware();
  operations();
  monitoring();
  software();
  arrivals();
}
