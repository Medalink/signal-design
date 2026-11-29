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

window.sdGlobeDemo = { canvas, globe, spin: getGlobe(document.querySelector('canvas[data-sd-globe="spin"]')) };
