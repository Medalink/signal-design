// The detectors: what the Parley bots and the e2e suites exercised on the newest build, and one bot pass stage by stage.
import { BOTS, BUILD, DETECTORS, NOW, clock, jobOf } from "./data.js";
import { checklist, esc, repoName, schedule, tone } from "./parts.js";
import { decide } from "./app.js";

export function startPass() {
  if (BOTS.pass) return;
  BOTS.pass = { at: NOW, step: 0, by: "owner" };
  decide({ subject: "Parley bots", from: "stopped", to: "one coverage pass", why: "Started by the owner on the control plane" }, { say: "The bots started one coverage pass" });
}

function counts(d) {
  const job = d.job ? jobOf(d.job) : null;
  const pass = d.by === "Bots" ? BOTS.pass : null;
  const bots = d.by === "Bots";
  const flagged = pass || (bots && !BOTS.last.flagged.length) ? 0 : (d.failed?.length ?? 0);
  let done = bots ? d.total - flagged : d.done;
  if (job) done = job.state === "running" ? Math.round((d.total * (job.value ?? 0)) / 100) : d.done;
  if (d.job && !job) done = d.total;
  if (pass) done = pass.step > d.stage ? d.total : 0;
  const running = (job?.state === "running" && done < d.total) || (pass && pass.step === d.stage) ? 1 : 0;
  return { flagged, done: Math.min(done, d.total - flagged), running, left: Math.max(0, d.total - flagged - done - running) };
}

export function coverageTotals() {
  const all = DETECTORS.map(counts);
  const sum = (key) => all.reduce((n, c) => n + c[key], 0);
  return { total: DETECTORS.reduce((n, d) => n + d.total, 0), done: sum("done"), flagged: sum("flagged"), left: sum("left") + sum("running") };
}

const squares = (status, n, label) => `<span class="sd-heatgrid-unit" data-status="${status}" title="${esc(label)}"></span>`.repeat(n);

function row(d) {
  const c = counts(d);
  const says = c.flagged ? d.failed.join("; ") : c.running ? "running now" : c.left ? (d.waits ?? "not yet") : "";
  return `<div class="sd-heatgrid-row" role="row">
    <div class="sd-heatgrid-name" role="rowheader"><b>${esc(d.name)}</b><span><span>${esc(d.by)}</span>${says ? `<span${tone(c.flagged ? "danger" : c.running ? null : "warning")}>${esc(says)}</span>` : ""}</span></div>
    <div class="sd-heatgrid-cell" role="cell">${squares("failed", c.flagged, "flagged")}${squares("done", c.done, "exercised")}${squares("running", c.running, "running now")}${squares("queued", c.left, "not yet")}</div>
    <div class="sd-heatgrid-end" role="cell"><span><b>${c.done + c.flagged}</b> of ${d.total}</span></div>
  </div>`;
}

/** The newest build, one square for each thing a detector exercises on it. */
export function coverage() {
  return `<figure class="sd-heatgrid cp-coverage" data-chart-theme="spectrum" style="--cols: 1; --tracks: minmax(0, 6fr); --name-w: minmax(13rem, 2fr); --end-w: minmax(6rem, 1fr); --unit: 14px" aria-labelledby="cp-cover-h">
    <div class="sd-heatgrid-head"><span class="sd-label sd-label-strong" id="cp-cover-h">${repoName(BUILD.repo)} ${esc(BUILD.sha)}, in the real app since ${clock(BUILD.live)}</span>
      <div class="sd-heatgrid-key"><span data-status="done"><i></i>Exercised</span><span data-status="running"><i></i>Running now</span><span data-status="queued"><i></i>Not yet</span><span data-status="failed"><i></i>Flagged</span></div>
    </div>
    <div class="sd-heatgrid-board" role="table" aria-labelledby="cp-cover-h">${DETECTORS.map(row).join("")}</div>
  </figure>`;
}

/** One bot pass as its stages with times against the targets, and the passes of the day. */
export function passView() {
  const { last, pass, stages, target } = BOTS;
  const steps = stages.map(([name, seconds], i) => {
    if (!pass) return { name, status: last.steps[i][0], result: last.steps[i][1] };
    return { name, status: i < pass.step ? "done" : i === pass.step ? "running" : "queued", result: i < pass.step ? "passed" : `target ${seconds} s`, value: i === pass.step ? 50 : null };
  });
  const from = NOW - 12;
  return `${checklist(pass ? `The pass running now, target ${target} s` : `Last pass, ${clock(last.at)}: ${last.took} of a ${target} s target`, steps)}
    ${schedule({ title: `Bot passes, ${clock(from)} to now`, start: from, end: NOW + 0.5, now: NOW, step: 2, rows: [
      { name: "Coverage passes", sub: "one for each Parley build", blocks: [...BOTS.passes.map(([at, ok]) => [at, at + 0.12, ok ? "completed" : "conflict", ok ? "passed" : "raised a flag"]), ...(pass ? [[pass.at, NOW + 0.1, "driving", "running"]] : [])] },
      ...BOTS.always.map(([name, what]) => ({ name, sub: "always on", blocks: [[from, NOW, "driving", what]] })),
    ], legend: ["driving", "completed", "conflict"], words: { driving: "Running", completed: "Passed", conflict: "Raised a flag" } })}`;
}

/** The facts of the bots as [label, markup] pairs. */
export function botFacts() {
  const { last, pass, measured } = BOTS;
  return [
    ["Now", pass ? `One coverage pass, started ${clock(pass.at)} by ${pass.by}` : "Stopped. They start when a Parley build lands"],
    ["Last pass", `${clock(last.at)}, ${esc(last.took)}, after ${esc(last.why)}`],
    ["Build covered", `<code>${esc(last.build)}</code>`],
    ["Flagged", last.flagged.length ? `<a class="sd-btn-link" href="#flags/flag:${last.flagged[0]}">Mira could not hear Nell</a>` : "Nothing"],
    ["A newer build", "Cancels a pass that is still running"],
    ["A day", `${measured.builds} builds, ${esc(measured.budget)} of bot time`],
    ["Before", esc(measured.before)],
    ["Measured", esc(measured.nodes)],
    ["Bots", `${BOTS.voice.join(", ")}; AI personas ${BOTS.personas.join(" and ")}`],
  ];
}
