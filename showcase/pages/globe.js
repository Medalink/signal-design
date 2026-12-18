import { mountGlobe, getGlobe } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const canvas = document.getElementById("globe-routes-canvas");
const cities = [
  { id: "new-york", lat: 40.7, lon: -74, label: "New York" },
  { id: "london", lat: 51.5, lon: -0.1, label: "London" },
  { id: "frankfurt", lat: 50.1, lon: 8.7, label: "Frankfurt" },
  { id: "lagos", lat: 6.5, lon: 3.4, label: "Lagos" },
  { id: "cairo", lat: 30, lon: 31.2, label: "Cairo", tone: "warning" },
  { id: "nairobi", lat: -1.3, lon: 36.8, label: "Nairobi", tone: "success" },
  { id: "mumbai", lat: 19.1, lon: 72.9, label: "Mumbai" },
  { id: "singapore", lat: 1.4, lon: 103.8, label: "Singapore" },
  { id: "tokyo", lat: 35.7, lon: 139.7, label: "Tokyo" },
  { id: "sydney", lat: -33.9, lon: 151.2, label: "Sydney" },
  { id: "sao-paulo", lat: -23.6, lon: -46.6, label: "São Paulo" },
  { id: "san-francisco", lat: 37.8, lon: -122.4, label: "San Francisco", tone: "danger" },
];
const globe = mountGlobe(canvas, {
  points: cities,
  arcs: [
    { id: "atlantic-north", from: "new-york", to: "london", state: "active" },
    { id: "atlantic-south", from: "sao-paulo", to: "lagos", state: "idle" },
    { id: "channel", from: "london", to: "frankfurt", state: "idle" },
    { id: "mediterranean", from: "frankfurt", to: "cairo", state: "pending" },
    { id: "nile", from: "cairo", to: "nairobi", state: "idle" },
    { id: "silk-road", from: "frankfurt", to: "mumbai", via: [[41, 29]], state: "active", tone: "success" },
    { id: "indian-ocean", from: "mumbai", to: "singapore", state: "idle" },
    { id: "southern-cross", from: "singapore", to: "sydney", state: "idle" },
    { id: "transpacific", from: "san-francisco", to: "tokyo", state: "active" },
    { id: "pacific-south", from: "sydney", to: "sao-paulo", via: [[-45, -125]], state: "idle" },
    { id: "polar", from: "new-york", to: "tokyo", via: [[78, -40], [80, 60]], state: "idle" },
    { id: "south-atlantic-cut", from: "lagos", to: "sao-paulo", state: "cut" },
    { id: "gulf", from: "cairo", to: "mumbai", state: "idle" },
    { id: "transamerica", from: "san-francisco", to: "new-york", state: "idle" },
  ],
  view: { lat: 25, lon: 10 },
});

const buttons = new Map([...document.querySelectorAll("[data-globe-point]")].map((b) => [b.dataset.globePoint, b]));
const live = document.getElementById("globe-routes-live");
canvas.addEventListener("sd:globe-select", (event) => {
  const { id } = event.detail;
  for (const [pid, button] of buttons) button.setAttribute("aria-pressed", String(pid === id));
  const point = cities.find((p) => p.id === id);
  live.textContent = point ? `Selected: ${point.label}` : "Nothing selected.";
});
for (const [id, button] of buttons) {
  button.addEventListener("click", () => {
    const point = cities.find((p) => p.id === id);
    globe.select(id);
    globe.flyTo({ lat: point.lat, lon: point.lon });
  });
}

const threat = { id: "node-0842", lat: -9, lon: -62, label: "NODE-0842", tone: "danger", size: 7, halo: true, showLabel: true };
const relays = [
  { id: "relay-boston", lat: 42.4, lon: -71.1 },
  { id: "relay-dakar", lat: 14.7, lon: -17.4 },
  { id: "relay-lisbon", lat: 38.7, lon: -9.1 },
  { id: "relay-reykjavik", lat: 64.1, lon: -21.9 },
  { id: "relay-bogota", lat: 4.7, lon: -74.1 },
  { id: "relay-recife", lat: -8.1, lon: -34.9 },
  { id: "relay-luanda", lat: -8.8, lon: 13.2 },
  { id: "relay-santiago", lat: -33.4, lon: -70.7 },
  { id: "relay-mexico", lat: 19.4, lon: -99.1 },
];
const sources = [
  { id: "source-lagos", lat: 6.5, lon: 3.4, tone: "danger" },
  { id: "source-madrid", lat: 40.4, lon: -3.7, tone: "danger" },
  { id: "source-miami", lat: 25.8, lon: -80.2, tone: "danger" },
];
const mesh = [
  ["relay-boston", "relay-reykjavik"], ["relay-reykjavik", "relay-lisbon"], ["relay-lisbon", "relay-dakar"],
  ["relay-dakar", "relay-recife"], ["relay-recife", "relay-luanda"], ["relay-boston", "relay-bogota"],
  ["relay-bogota", "relay-santiago"], ["relay-mexico", "relay-bogota"], ["relay-mexico", "relay-boston"],
  ["relay-recife", "relay-santiago"], ["relay-dakar", "relay-luanda"], ["relay-lisbon", "relay-boston"],
].map(([from, to]) => ({ id: `${from}-${to}`, from, to, style: "mesh" }));

function scene(contained) {
  return {
    points: [{ ...threat, tone: contained ? "success" : "danger" }, ...relays, ...sources],
    arcs: [
      ...mesh,
      ...sources.map((s) => ({ id: `${s.id}-stream`, from: s.id, to: threat.id, style: "stream", tone: "danger", state: contained ? "cut" : "idle" })),
    ],
    rings: [{ id: "threat-ring", lat: threat.lat, lon: threat.lon, radiusDeg: 9, tone: contained ? "success" : "danger", pulse: !contained, halo: !contained, dashed: contained }],
  };
}

const commandCanvas = document.getElementById("globe-command-canvas");
const command = mountGlobe(commandCanvas, { ...scene(false), view: { lat: 12, lon: -40 }, atmosphere: true, backside: true, borders: true, cities: true, graticule: false });

const sweepButton = document.getElementById("globe-command-sweep");
const commandLive = document.getElementById("globe-command-live");
sweepButton.addEventListener("click", () => {
  if (sweepButton.getAttribute("aria-busy") === "true") return;
  sweepButton.setAttribute("aria-busy", "true");
  commandLive.textContent = "Isolating NODE-0842.";
  command.sweep({
    lat: threat.lat,
    lon: threat.lon,
    tone: "success",
    onComplete() {
      command.update(scene(true));
      sweepButton.removeAttribute("aria-busy");
      commandLive.textContent = "NODE-0842 isolated: 3 links cut.";
    },
  });
});
document.getElementById("globe-command-reset").addEventListener("click", () => {
  if (sweepButton.getAttribute("aria-busy") === "true") return;
  command.update(scene(false));
  commandLive.textContent = "Under attack from 3 links.";
});

window.sdGlobeDemo = { canvas, globe, command, commandCanvas, spin: getGlobe(document.querySelector('canvas[data-sd-globe="spin"]')) };
