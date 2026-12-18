/**
 * Sample data for the horsem4n security operations example app: one day of
 * threats against a fictional fleet of protected nodes. Real cities, invented
 * nodes and numbers. No DOM; security.js renders every piece from here.
 */

export const BRAND = "horsem4n";
export const NOW_LABEL = "10 Dec 2026, 15:42 UTC";
export const THREAT_ID = "node-0842";

/** @typedef {"na" | "eu" | "ap" | "sa" | "mea"} RegionId */

/** @type {{ id: string, code: string, city: string, region: RegionId, lat: number, lon: number, hub?: boolean }[]} */
export const NODES = [
  { id: "node-0276", code: "NODE-0276", city: "Kansas City", region: "na", lat: 39.0, lon: -94.6, hub: true },
  { id: "node-0118", code: "NODE-0118", city: "New York", region: "na", lat: 40.7, lon: -74.0 },
  { id: "node-0433", code: "NODE-0433", city: "San Francisco", region: "na", lat: 37.8, lon: -122.4 },
  { id: "node-0391", code: "NODE-0391", city: "Toronto", region: "na", lat: 43.7, lon: -79.4 },
  { id: "node-0657", code: "NODE-0657", city: "Mexico City", region: "na", lat: 19.4, lon: -99.1 },
  { id: "node-0712", code: "NODE-0712", city: "Atlanta", region: "na", lat: 33.7, lon: -84.4 },
  { id: "node-0842", code: "NODE-0842", city: "Bogotá", region: "sa", lat: 4.7, lon: -74.1, hub: true },
  { id: "node-0905", code: "NODE-0905", city: "São Paulo", region: "sa", lat: -23.5, lon: -46.6 },
  { id: "node-0968", code: "NODE-0968", city: "Santiago", region: "sa", lat: -33.4, lon: -70.7 },
  { id: "node-1024", code: "NODE-1024", city: "Lima", region: "sa", lat: -12.0, lon: -77.0 },
  { id: "node-0987", code: "NODE-0987", city: "Buenos Aires", region: "sa", lat: -34.6, lon: -58.4 },
  { id: "node-1317", code: "NODE-1317", city: "Frankfurt", region: "eu", lat: 50.1, lon: 8.7, hub: true },
  { id: "node-1209", code: "NODE-1209", city: "London", region: "eu", lat: 51.5, lon: -0.1 },
  { id: "node-1288", code: "NODE-1288", city: "Paris", region: "eu", lat: 48.9, lon: 2.3 },
  { id: "node-1352", code: "NODE-1352", city: "Stockholm", region: "eu", lat: 59.3, lon: 18.1 },
  { id: "node-1176", code: "NODE-1176", city: "Madrid", region: "eu", lat: 40.4, lon: -3.7 },
  { id: "node-0519", code: "NODE-0519", city: "Dubai", region: "mea", lat: 25.2, lon: 55.3, hub: true },
  { id: "node-0561", code: "NODE-0561", city: "Lagos", region: "mea", lat: 6.5, lon: 3.4 },
  { id: "node-0588", code: "NODE-0588", city: "Johannesburg", region: "mea", lat: -26.2, lon: 28.0 },
  { id: "node-0533", code: "NODE-0533", city: "Cairo", region: "mea", lat: 30.0, lon: 31.2 },
  { id: "node-0602", code: "NODE-0602", city: "Nairobi", region: "mea", lat: -1.3, lon: 36.8 },
  { id: "node-2093", code: "NODE-2093", city: "Tokyo", region: "ap", lat: 35.7, lon: 139.7, hub: true },
  { id: "node-2041", code: "NODE-2041", city: "Singapore", region: "ap", lat: 1.35, lon: 103.8 },
  { id: "node-2117", code: "NODE-2117", city: "Sydney", region: "ap", lat: -33.9, lon: 151.2 },
  { id: "node-2066", code: "NODE-2066", city: "Mumbai", region: "ap", lat: 19.1, lon: 72.9 },
  { id: "node-2150", code: "NODE-2150", city: "Seoul", region: "ap", lat: 37.6, lon: 127.0 },
];

const MESH_PAIRS = [
  ["node-0276", "node-0118"], ["node-0276", "node-0433"], ["node-0276", "node-0391"], ["node-0276", "node-0712"],
  ["node-0276", "node-0657"], ["node-0118", "node-0391"], ["node-0118", "node-0712"], ["node-0433", "node-0657"],
  ["node-0712", "node-0657"], ["node-0657", "node-0842"], ["node-0712", "node-0842"], ["node-0842", "node-1024"],
  ["node-0842", "node-0905"], ["node-1024", "node-0968"], ["node-0968", "node-0987"], ["node-0987", "node-0905"],
  ["node-0118", "node-1209"], ["node-0391", "node-1209"], ["node-0905", "node-0561"], ["node-1209", "node-1288"],
  ["node-1288", "node-1317"], ["node-1317", "node-1352"], ["node-1209", "node-1352"], ["node-1288", "node-1176"],
  ["node-1176", "node-0561"], ["node-1317", "node-0533"], ["node-0533", "node-0519"], ["node-0561", "node-0602"],
  ["node-0602", "node-0588"], ["node-0561", "node-0588"], ["node-0602", "node-0519"], ["node-0519", "node-2066"],
  ["node-2066", "node-2041"], ["node-2041", "node-2117"], ["node-2041", "node-2150"], ["node-2150", "node-2093"],
  ["node-2093", "node-2117"], ["node-2066", "node-2150"], ["node-0433", "node-2093"], ["node-0588", "node-2117"],
];

/** @type {{ id: string, from: string, to: string, style: "mesh" }[]} */
export const MESH = MESH_PAIRS.map(([from, to]) => ({ id: `${from}~${to}`, from, to, style: "mesh" }));

const STREAM_SOURCES = [
  "node-0118", "node-0433", "node-0391", "node-0657", "node-0712", "node-0905", "node-0968",
  "node-1024", "node-0987", "node-1209", "node-1176", "node-1288", "node-0561", "node-0588",
];

/** Every link into the threat. Isolating it closes them in this order. */
export const STREAMS = STREAM_SOURCES.map((from, i) => ({ id: `stream-${from}`, from, to: THREAT_ID, order: i }));

/** @type {{ id: RegionId, code: string, label: string, count: number, share: number, nodeId: string, view: { lat: number, lon: number } }[]} */
export const REGIONS = [
  { id: "na", code: "NA", label: "North America", count: 903, share: 37, nodeId: "node-0276", view: { lat: 32, lon: -92 } },
  { id: "eu", code: "EU", label: "Europe", count: 598, share: 25, nodeId: "node-1317", view: { lat: 44, lon: 10 } },
  { id: "ap", code: "AP", label: "Asia Pacific", count: 525, share: 22, nodeId: "node-2093", view: { lat: 20, lon: 125 } },
  { id: "sa", code: "SA", label: "South America", count: 214, share: 9, nodeId: "node-0842", view: { lat: -8, lon: -66 } },
  { id: "mea", code: "MEA", label: "Middle East, Africa", count: 179, share: 7, nodeId: "node-0519", view: { lat: 14, lon: 38 } },
];

/** @type {{ id: string, label: string, count: number, share: number, nodeId: string, nodes: string[] }[]} */
export const VECTORS = [
  { id: "credentials", label: "Stolen credentials", count: 742, share: 31, nodeId: "node-0276", nodes: ["node-0276", "node-0118", "node-0433", "node-0391"] },
  { id: "injection", label: "Prompt injection", count: 614, share: 25, nodeId: "node-1317", nodes: ["node-1317", "node-1209", "node-1288", "node-1352"] },
  { id: "theft", label: "Data theft", count: 491, share: 20, nodeId: "node-0842", nodes: ["node-0842", "node-0905", "node-1024"] },
  { id: "tampering", label: "Model tampering", count: 335, share: 14, nodeId: "node-2093", nodes: ["node-2093", "node-2150", "node-2041", "node-2117"] },
  { id: "supply", label: "Supply chain", count: 237, share: 10, nodeId: "node-0519", nodes: ["node-0519", "node-0533", "node-2066", "node-0602"] },
];

/** The events worth a look, newest first. `notable` ones sit in the status bar. */
export const EVENTS = [
  { nodeId: "node-0842", time: "15:41", vector: "theft", notable: true },
  { nodeId: "node-1317", time: "15:38", vector: "injection", status: "stopped", notable: true },
  { nodeId: "node-0276", time: "15:33", vector: "credentials", status: "stopped", notable: true },
  { nodeId: "node-2093", time: "15:32", vector: "tampering", status: "stopped", notable: true },
  { nodeId: "node-0519", time: "15:27", vector: "supply", status: "stopped", notable: false },
];

export const TOTAL_THREATS = 2419;
export const STOPPED_BEFORE = 2418;

export const TICKS_PER_DAY = 96;
const NOW_MINUTES = 15 * 60 + 42;
const PEAK = { at: 7 * 60, threats: 58 };
const CEILING = PEAK.threats - 9;

const clockOf = (minutes) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/**
 * One tick per 15 minutes, newest first: tick 0 is the quarter hour now runs
 * in and sits at 12 o'clock on the dial, tick i is 3.75° further back,
 * counterclockwise. The day peaks at 07:00 and the ticks add up to the day's
 * total.
 * @type {{ index: number, start: string, hoursAgo: number, threats: number }[]}
 */
export const TICKS = (() => {
  const nowStart = NOW_MINUTES - (NOW_MINUTES % 15);
  const rows = Array.from({ length: TICKS_PER_DAY }, (_, index) => {
    const start = nowStart - index * 15;
    const hour = (((start % 1440) + 1440) % 1440) / 60;
    const fromPeak = Math.min(Math.abs(hour - 7), 24 - Math.abs(hour - 7));
    const fromAfternoon = Math.abs(hour - 14.5);
    const wave = 13 + 34 * Math.exp(-(fromPeak ** 2) / (2 * 1.3 ** 2)) + 12 * Math.exp(-(fromAfternoon ** 2) / 4);
    const jitter = Math.sin(index * 12.9898) * 4 + Math.cos(index * 4.1414) * 3;
    return { index, start: clockOf(start), hoursAgo: (NOW_MINUTES - start) / 60, threats: Math.max(6, Math.round(wave + jitter)) };
  });
  const peak = rows.find((row) => row.start === clockOf(PEAK.at));
  for (const row of rows) row.threats = row === peak ? PEAK.threats : Math.min(CEILING, row.threats);
  let rest = TOTAL_THREATS - rows.reduce((sum, row) => sum + row.threats, 0);
  for (let i = 0; rest !== 0; i = (i + 1) % rows.length) {
    const row = rows[i];
    if (row === peak) continue;
    const step = Math.sign(rest);
    if (row.threats + step < 6 || row.threats + step > CEILING) continue;
    row.threats += step;
    rest -= step;
  }
  return rows;
})();

export const BUSIEST = TICKS.reduce((best, tick) => (tick.threats > best.threats ? tick : best), TICKS[0]);

/** @typedef {"waiting" | "isolating" | "isolated"} Phase */

/** The response stages, with their time in ms once known. */
export const STAGES = [
  { id: "detect", label: "Detect", ms: 18 },
  { id: "analyse", label: "Analyse", ms: 64 },
  { id: "contain", label: "Contain", ms: 47 },
  { id: "secure", label: "Secure", ms: 21 },
];

/** @type {Record<Phase, { title: [string, string], tone: "danger" | "success" | null, lede: string, badge: { text: string, tone: string } }>} */
export const VERDICTS = {
  waiting: {
    title: ["One threat", "needs you."],
    tone: "danger",
    lede: `${BRAND} stopped 2,418 of 2,419 threats today by itself. This one is on a live server, so it waits for you.`,
    badge: { text: "High risk", tone: "danger" },
  },
  isolating: {
    title: ["Cutting off", "NODE-0842."],
    tone: null,
    lede: `${BRAND} is closing its 14 links to the rest of the network.`,
    badge: { text: "Isolating", tone: "pending" },
  },
  isolated: {
    title: ["Every threat", "is stopped."],
    tone: "success",
    lede: "All 2,419 of today's threats are stopped. NODE-0842 is cut off and its 14 links are closed.",
    badge: { text: "Isolated", tone: "success" },
  },
};

export const METRICS = [
  { id: "nodes", label: "Nodes protected", value: "1,284,906", delta: "+1.1%" },
  { id: "events", label: "Events checked", value: "18.5", unit: "M", delta: "+3.4%" },
  { id: "stopped", label: "Threats stopped", value: "2,418", delta: "+2.4%" },
  { id: "response", label: "Average response", value: "150", unit: "ms", delta: "−13 ms" },
];
