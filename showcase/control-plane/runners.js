// Runners: every machine and lane that takes work on one page, and one machine in detail.
import { DECISIONS, LANES, MACHINES } from "./data.js";
import { change, pageHead, region } from "./parts.js";
import * as machines from "./machines.js";
import * as lanes from "./lanes.js";

export const live = true;

const OUTSIDE = (l) => l.kind !== "owned";

function all() {
  const outside = LANES.filter(OUTSIDE);
  const on = MACHINES.filter((m) => !m.resting).length + outside.filter((l) => !l.retired).length;
  const hot = machines.hotCount();
  const low = lanes.lowLane();
  const faint = [hot ? `${hot} running hot.` : "", low ? `${low.name} pass ${low.pass[0]} of ${low.pass[1]} runs.` : ""].filter(Boolean).join(" ");
  const names = new Set([...MACHINES.map((m) => m.id), ...LANES.map((l) => l.name)]);
  const decided = DECISIONS.filter((d) => names.has(d.subject)).slice(0, 5);
  return `${pageHead(`${MACHINES.length} machines and ${outside.length} lanes, ${on} taking work.`, faint, machines.enrollButton())}
  <div class="sd-regions">
    ${machines.machineRegion(lanes.homeMeta())}
    ${lanes.laneKinds()}
    ${machines.machineJobs()}
    ${lanes.laneJobs()}
    ${lanes.laneRank()}
    ${machines.storageRegion()}
    ${region("Decisions", `<a class="sd-btn-link" href="#decisions">All ${DECISIONS.length} today</a>`, `<ul class="sd-changes">${decided.map(change).join("")}</ul>`)}
  </div>`;
}

export const render = (arg) => (arg ? machines.detail(arg) : all());

export function wire(root) {
  machines.wire(root);
  lanes.wire(root);
}
