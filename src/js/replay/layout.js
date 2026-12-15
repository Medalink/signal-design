import { icon } from "../icons.js";

let instance = 0;

export function layout(root, actions) {
  const prefix = `sd-replay-${++instance}-`;
  const shell = root.querySelector(".sd-shell");
  const main = shell?.querySelector(".sd-shell-main");
  if (!main || root.classList.contains("sd-replay")) throw new Error("Use an unmounted Signal shell with a main area for Replay.");
  root.classList.add("sd-replay");
  shell.classList.add("rp");
  main.dataset.joined = "";
  main.innerHTML = `
    <header class="rp-header">
      <div class="rp-from">
        <button class="sd-btn sd-btn-ghost sd-btn-icon" hidden data-rp="return" data-replay="home" aria-label="Back to activity">${icon("chevron-left")}</button>
        <button class="sd-btn sd-btn-ghost" data-rp="open" id="${prefix}open" data-sd-open="${prefix}history" aria-haspopup="dialog">
          ${icon("comment")}<span data-rp="source" id="${prefix}source">Open history</span>${icon("chevron-down")}
        </button>
        <span class="sd-badge" data-rp="sample" id="${prefix}sample" hidden></span>
        <label class="rp-live" hidden>Live<input type="checkbox" role="switch" autocomplete="off" data-rp="live" id="${prefix}live"></label>
        <button class="sd-btn sd-btn-primary" data-rp="demo" hidden>${icon("play")}<span data-rp="demo-label">Run demo</span></button>
      </div>
      <div class="sd-seg" data-rp="views" id="${prefix}views" role="group" aria-label="Visualization">
        <button aria-pressed="true" data-view="model">Model</button>
        <button aria-pressed="false" data-view="layer">Layer</button>
        <button aria-pressed="false" data-view="draft" hidden>Drafts</button>
        <button aria-pressed="false" data-view="context">Context</button>
        <button aria-pressed="false" data-view="stats" hidden>Stats</button>
        <button aria-pressed="false" data-view="messages" hidden>Messages</button>
      </div>
      <div class="rp-header-actions">
        <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="cinema" id="${prefix}cinema" aria-label="Focus mode" aria-pressed="false" data-sd-tip="Focus mode (F)">${icon("expand")}</button>
        <button class="sd-btn sd-btn-ghost" data-rp="inspect" id="${prefix}inspect" data-sd-shell="aside" aria-controls="${prefix}inspector" aria-label="Inspector">${icon("sliders")}<span>Inspect</span></button>
      </div>
    </header>

    <p class="rp-demo-notice" data-rp="demo-notice" role="status"></p>
    <div class="sd-shell-content rp-stage" data-rp="replay" id="${prefix}replay">
      <section class="rp-activity" data-rp="activity" hidden></section>
      <section class="rp-wait" data-rp="wait" id="${prefix}wait" hidden>
        ${icon("object")}
        <h1 aria-live="polite" data-rp="wait-title" id="${prefix}wait-title"></h1>
        <p data-rp="wait-detail" id="${prefix}wait-detail"></p>
        <button class="sd-btn" data-rp="stop-live" id="${prefix}stop-live">Turn off Live</button>
      </section>
      <div class="rp-overview">
        <div class="rp-heading">
          <h1 data-rp="model" id="${prefix}model">Replay</h1>
          <p data-rp="hardware" id="${prefix}hardware"></p>
        </div>
        <dl class="rp-stats">
          <div><dt data-rp="rate-name">Decode</dt><dd><span data-rp="rate" id="${prefix}rate"></span> <small>tok/s</small></dd></div>
          <div><dt>First token</dt><dd><span data-rp="first" id="${prefix}first"></span> <small>ms</small></dd></div>
          <div><dt>Cache hit</dt><dd data-rp="cache" id="${prefix}cache"></dd></div>
        </dl>
      </div>
      <div class="rp-capacity" data-rp="capacity" hidden>
        <span data-rp="capacity-label">Context</span>
        <div class="sd-meter" data-rp="capacity-track" role="meter" aria-label="Context used" aria-valuemin="0"></div>
        <span data-rp="capacity-count"></span>
        <strong data-rp="capacity-pct"></strong>
      </div>
      <section class="rp-metrics" data-rp="statistics" tabindex="0" aria-label="Model and runtime statistics" hidden></section>
      <section class="rp-transcript" data-rp="transcript" id="${prefix}transcript" aria-label="Saved messages" hidden></section>
      <div class="rp-world" data-rp="world" id="${prefix}world">
        <canvas data-rp="scene" id="${prefix}scene" role="img" aria-label="Interactive model layers" tabindex="0" aria-describedby="${prefix}camera-keys"></canvas>
        <span data-rp="camera-keys" id="${prefix}camera-keys" class="sd-sr-only">Arrow keys select a layer. Enter opens the layer. Use plus and minus to zoom and R to reset the view.</span>
        <div data-rp="hover" id="${prefix}hover" class="rp-hover" hidden></div>
        <button class="sd-btn sd-btn-icon" aria-label="Exit focus mode" data-sd-tip="Exit focus mode (Esc)" data-rp="exit" id="${prefix}exit">${icon("contract")}</button>
      </div>
      <div class="rp-viewbar" data-rp="viewbar" id="${prefix}viewbar">
        <div class="rp-layer-choice" role="group" aria-label="Model layers">
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="idle-prev" aria-label="Previous model layer">${icon("chevron-left")}</button>
          <span data-rp="idle-layer" aria-live="polite"></span>
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="idle-next" aria-label="Next model layer">${icon("chevron-right")}</button>
        </div>
        <div class="rp-key" data-rp="key" id="${prefix}key"></div>
        <button data-rp="follow" id="${prefix}follow" class="sd-btn" aria-controls="${prefix}lesson" aria-expanded="false">${icon("book")}Follow token</button>
        <div class="rp-camera" role="group" aria-label="Camera">
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="less" id="${prefix}less" aria-label="Zoom out" data-sd-tip="Zoom out (−)">${icon("minus")}</button>
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="fit" id="${prefix}fit" aria-label="Reset camera" data-sd-tip="Reset camera (R)">${icon("restore")}</button>
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="more" id="${prefix}more" aria-label="Zoom in" data-sd-tip="Zoom in (+)">${icon("plus")}</button>
        </div>
      </div>
      <section data-rp="waiting-stats" class="rp-metrics" tabindex="0" aria-label="Live model and server statistics" hidden></section>
      <section data-rp="lesson" id="${prefix}lesson" hidden aria-labelledby="${prefix}lesson-title">
        <header>
          <div class="rp-pair">
            <span data-rp="lesson-prefix" id="${prefix}lesson-prefix"></span><span data-rp="lesson-in" id="${prefix}lesson-in"></span>${icon("arrow-right")}<strong data-rp="lesson-out" id="${prefix}lesson-out"></strong>
          </div>
          <button data-rp="lesson-close" id="${prefix}lesson-close" class="sd-btn sd-btn-icon sd-btn-ghost" aria-label="Close walkthrough">${icon("close")}</button>
        </header>
        <div data-rp="lesson-steps" id="${prefix}lesson-steps" role="group" aria-label="Follow one prediction">
          <button class="sd-btn sd-btn-ghost" aria-current="step">Input</button>
          <button class="sd-btn sd-btn-ghost">Memory</button>
          <button class="sd-btn sd-btn-ghost">Experts</button>
          <button class="sd-btn sd-btn-ghost">Update</button>
          <button class="sd-btn sd-btn-ghost">Output</button>
        </div>
        <div class="rp-illustration">
          <svg data-rp="lesson-graphic" id="${prefix}lesson-graphic" role="group" aria-label="Expert routing weights" aria-hidden="true"></svg>
        </div>
        <div class="rp-explanation" aria-live="polite" aria-atomic="true">
          <h2 data-rp="lesson-title" id="${prefix}lesson-title"></h2>
          <p data-rp="lesson-body" id="${prefix}lesson-body"></p>
        </div>
        <footer>
          <div data-rp="lesson-layer" id="${prefix}lesson-layer">
            <button data-rp="earlier" id="${prefix}earlier" class="sd-btn sd-btn-icon sd-btn-ghost" aria-label="Go back one layer">${icon("chevron-left")}</button>
            <span data-rp="lesson-kind" id="${prefix}lesson-kind"></span>
            <button data-rp="later" id="${prefix}later" class="sd-btn sd-btn-icon sd-btn-ghost" aria-label="Go forward one layer">${icon("chevron-right")}</button>
          </div>
          <button data-rp="lesson-prev" id="${prefix}lesson-prev" class="sd-btn sd-btn-icon" aria-label="Previous step">${icon("chevron-left")}</button>
          <button data-rp="lesson-next" id="${prefix}lesson-next" class="sd-btn sd-btn-primary"><span data-rp="lesson-action" id="${prefix}lesson-action">Next</span>${icon("arrow-right")}</button>
        </footer>
      </section>
    </div>

    <div class="sd-shell-dock rp-dock">
      <p class="rp-status" data-rp="status" id="${prefix}status" role="status" hidden></p>
      <div class="rp-queue" data-rp="queue" id="${prefix}queue" hidden></div>
      <section data-rp="no-trace" id="${prefix}no-trace" class="rp-empty" hidden>
        <div><h2 data-rp="availability" id="${prefix}availability">Token totals only</h2><p data-rp="reason" id="${prefix}reason"></p></div>
        <button class="sd-btn" data-sd-open="${prefix}history">Choose another run</button>
      </section>
      <div class="rp-tokens" data-rp="tokens" id="${prefix}tokens" role="group" aria-label="Output tokens"></div>
      <div class="sd-scrub" data-rp="scrub" id="${prefix}scrub" role="slider" aria-label="Seek to token" tabindex="0" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1"></div>
      <div class="rp-controls">
        <div class="rp-transport" role="group" aria-label="Playback">
          <button data-rp="back" id="${prefix}back" class="sd-btn sd-btn-icon sd-btn-ghost" aria-label="Previous token" data-sd-tip="Previous token (←)">${icon("chevron-left")}</button>
          <button data-rp="play" id="${prefix}play" class="sd-btn sd-btn-icon sd-btn-primary" aria-label="Play" aria-keyshortcuts="Space" data-sd-tip="Play (Space)">${icon("play")}</button>
          <button data-rp="forward" id="${prefix}forward" class="sd-btn sd-btn-icon sd-btn-ghost" aria-label="Next token" data-sd-tip="Next token (→)">${icon("chevron-right")}</button>
        </div>
        <span class="rp-position" data-rp="position" id="${prefix}position"></span>
        <div class="rp-speed">
          <span data-rp="live-position" id="${prefix}live-position" role="status" hidden></span>
          <label for="${prefix}speed">Playback</label>
          <select data-rp="speed" id="${prefix}speed" aria-label="Playback speed">
            <option value="0.5">0.5 tok/s</option>
            <option value="1">1 tok/s</option>
            <option value="4" selected>4 tok/s</option>
            <option value="8">8 tok/s</option>
            <option value="16">16 tok/s</option>
            <option value="0">Real time</option>
          </select>
          <button data-rp="loop" id="${prefix}loop" class="sd-btn sd-btn-icon sd-btn-ghost" aria-label="Loop playback" aria-pressed="true" data-sd-tip="Loop playback">${icon("sync")}</button>
        </div>
      </div>
    </div>
  `;
  const template = document.createElement("template");
  template.innerHTML = `
<aside class="sd-shell-aside" data-rp="inspector" id="${prefix}inspector" aria-label="Inspector">
    <header class="sd-shell-aside-head"><h2>Inspector</h2><button class="sd-btn sd-btn-icon sd-btn-ghost" data-sd-shell="aside" aria-label="Close inspector">${icon("close")}</button></header>
    <div class="rp-details">
      <section class="rp-token-panel">
        <div class="rp-line"><h3 data-rp="token-title" id="${prefix}token-title">Generated token</h3><span data-rp="step" id="${prefix}step"></span></div>
        <div class="rp-line"><span class="rp-word" data-rp="word" id="${prefix}word"></span><span data-rp="latency" id="${prefix}latency"></span></div>
      </section>
      <section data-rp="context-detail" id="${prefix}context-detail" hidden>
        <div class="rp-line"><h3>Context</h3><span data-rp="context-size" id="${prefix}context-size"></span></div>
        <div class="rp-volume" aria-hidden="true"><i data-rp="reuse-size" id="${prefix}reuse-size"></i><i data-rp="fresh-size" id="${prefix}fresh-size"></i><i data-rp="generated-size" id="${prefix}generated-size"></i></div>
        <dl class="sd-kv sd-kv-plain" data-rp="context-stats" id="${prefix}context-stats"></dl>
      </section>
      <section data-rp="draft-detail" id="${prefix}draft-detail" hidden>
        <div class="rp-line"><h3 data-rp="round" id="${prefix}round"></h3><span data-rp="acceptance" id="${prefix}acceptance"></span></div>
        <dl class="sd-kv sd-kv-plain" data-rp="branches" id="${prefix}branches"></dl>
      </section>
      <section class="rp-activation" data-rp="activation" id="${prefix}activation">
        <div class="rp-line"><h3 data-rp="state-title" id="${prefix}state-title" data-sd-tip="Size of the state vector at each layer">Residual norm</h3><span data-rp="norm" id="${prefix}norm"></span></div>
        <div class="rp-bars" data-rp="bars" id="${prefix}bars" role="slider" tabindex="0" aria-label="Selected layer" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1"></div>
        <div class="rp-line rp-axis"><span>L1</span><span data-rp="end-layer" id="${prefix}end-layer"></span></div>
        <div class="rp-line rp-layer">
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="prev-layer" id="${prefix}prev-layer" aria-label="Previous layer">${icon("chevron-left")}</button>
          <button class="sd-btn sd-btn-ghost" data-rp="layer" id="${prefix}layer" data-sd-tip="Open layer"></button>
          <button class="sd-btn sd-btn-icon sd-btn-ghost" data-rp="next-layer" id="${prefix}next-layer" aria-label="Next layer">${icon("chevron-right")}</button>
        </div>
      </section>
      <section class="rp-routing" data-rp="routing" id="${prefix}routing">
        <div class="rp-line"><h3 data-rp="weights-title" id="${prefix}weights-title" data-sd-tip="Each expert’s share of the routed weight">Routing weights</h3><span data-rp="routed" id="${prefix}routed"></span></div>
        <div class="rp-experts">
          <div class="rp-matrix" data-rp="matrix" id="${prefix}matrix" role="img" aria-label="Active experts"></div>
          <div class="rp-weights" data-rp="weights" id="${prefix}weights" role="group" aria-label="Share of routed weight"></div>
          <p data-rp="dense" id="${prefix}dense" hidden>Dense layer. The same feed-forward network processes every token.</p>
        </div>
      </section>
      <section class="rp-input" data-rp="input" id="${prefix}input">
        <div class="rp-line"><h3>Latest prompt</h3><span data-rp="prompt-count" id="${prefix}prompt-count"></span></div>
        <p data-rp="prompt" id="${prefix}prompt"></p>
      </section>
      <section data-rp="related" id="${prefix}related" hidden><h3>Recordings</h3><div data-rp="links" id="${prefix}links"></div></section>
      <section class="rp-record">
        <h3>Run</h3>
        <dl class="sd-kv sd-kv-plain" data-rp="record" id="${prefix}record"></dl>
        <p class="rp-note" data-rp="note" id="${prefix}note">Movement between layers is illustrative.</p>
      </section>
    </div>
  </aside>
  <div class="sd-shell-scrim" data-sd-shell="close"></div>
  `;
  const side = [...template.content.children];
  shell.append(...side);
  template.innerHTML = `
<dialog data-rp="history" id="${prefix}history" class="sd-dialog" aria-labelledby="${prefix}history-heading">
  <header class="sd-dialog-head"><h2 class="sd-dialog-title" data-rp="history-heading" id="${prefix}history-heading">Open history</h2><button class="sd-btn sd-btn-icon sd-btn-ghost" data-sd-close aria-label="Close history">${icon("close")}</button></header>
  <div class="sd-dialog-body">
    <div class="rp-actions" data-rp="actions" id="${prefix}actions" hidden></div>
    <label class="rp-line rp-live-row" hidden><span data-rp="live-label" id="${prefix}live-label"></span><input type="checkbox" role="switch" autocomplete="off" data-rp="history-live" id="${prefix}history-live"></label>
    <p class="rp-status" data-rp="notice" id="${prefix}notice" role="status" hidden></p>
    <div class="sd-seg" role="group" aria-label="History source" data-rp="mode" id="${prefix}mode">
      <button aria-pressed="true" data-mode="thread">Thread</button>
      <button aria-pressed="false" data-mode="dates">Date range</button>
    </div>
    <div class="sd-field" data-rp="search-field" id="${prefix}search-field"><label class="sd-field-label" for="${prefix}query">Find a thread</label><input data-rp="query" id="${prefix}query" type="search" placeholder="Title, ID, model or hardware" autocomplete="off"></div>
    <div class="rp-dates" data-rp="dates" id="${prefix}dates" hidden>
      <div class="sd-field"><label class="sd-field-label" for="${prefix}from">From</label><input type="date" data-rp="from" id="${prefix}from"></div>
      <div class="sd-field"><label class="sd-field-label" for="${prefix}to">Through</label><input type="date" data-rp="to" id="${prefix}to"></div>
    </div>
    <div class="sd-field"><label class="sd-field-label" for="${prefix}machine">Hardware</label>
      <select data-rp="machine" id="${prefix}machine"><option value="all">All hardware</option></select>
    </div>
    <div>
      <div class="rp-line"><h3 data-rp="matches" id="${prefix}matches" aria-live="polite" aria-atomic="true"></h3><button class="sd-btn sd-btn-sm sd-btn-ghost" data-rp="clear" id="${prefix}clear">Reset filters</button></div>
      <div data-rp="results" id="${prefix}results"></div>
      <button type="button" class="sd-btn" data-rp="more-results" id="${prefix}more-results" hidden>Show more</button>
    </div>
  </div>
  <footer class="sd-dialog-foot" data-rp="range-footer" id="${prefix}range-footer" hidden><button class="sd-btn sd-btn-primary" data-rp="open-range" id="${prefix}open-range">Open range</button></footer>
</dialog>

<dialog data-rp="settings" id="${prefix}settings" class="sd-dialog sd-dialog-sm" aria-labelledby="${prefix}settings-heading">
  <header class="sd-dialog-head"><h2 class="sd-dialog-title" data-rp="settings-heading" id="${prefix}settings-heading">Settings</h2><button class="sd-btn sd-btn-icon sd-btn-ghost" data-sd-close aria-label="Close settings">${icon("close")}</button></header>
  <div class="sd-dialog-body">
    <div class="sd-field"><span class="sd-field-label" data-rp="themes" id="${prefix}themes">Appearance</span>
      <div class="sd-seg sd-seg-wrap" role="group" aria-labelledby="${prefix}themes">
        <button data-sd-theme="ink" aria-pressed="true">Ink</button><button data-sd-theme="graphite" aria-pressed="false">Graphite</button>
        <button data-sd-theme="paper" aria-pressed="false">Paper</button><button data-sd-theme="auto" aria-pressed="false">System</button>
      </div>
    </div>
    <label class="rp-line" for="${prefix}labels">Diagram labels<input data-rp="labels" id="${prefix}labels" type="checkbox" role="switch" checked></label>
    <label class="rp-line" for="${prefix}fibers">Route lines<input data-rp="fibers" id="${prefix}fibers" type="checkbox" role="switch" checked></label>
    <label class="rp-line" for="${prefix}reduce">Reduce motion<input data-rp="reduce" id="${prefix}reduce" type="checkbox" role="switch"></label>
    <div><h3>Shortcuts</h3><dl class="sd-kv sd-kv-plain"><dt>Play or pause</dt><dd><kbd>Space</kbd></dd><dt>Step a token</dt><dd><kbd>←</kbd> <kbd>→</kbd></dd><dt>Focus mode</dt><dd><kbd>F</kbd></dd><dt>Reset camera</dt><dd><kbd>R</kbd></dd><dt>Back</dt><dd><kbd>Esc</kbd></dd></dl></div>
  </div>
</dialog>
  `;
  const dialogs = [...template.content.children];
  root.append(...dialogs);
  const nodes = new Map([...root.querySelectorAll("[data-rp]")].map(node => [node.dataset.rp, node]));
  const el = id => nodes.get(id);
  if (actions) {
    el("actions").append(actions);
    el("actions").hidden = false;
  }
  for (const slot of root.querySelectorAll("[data-icon-name]")) slot.outerHTML = icon(slot.dataset.iconName);
  return {
    el, shell,
    destroy() {
      for (const element of [...side, ...dialogs]) element.remove();
      root.classList.remove("sd-replay");
      shell.classList.remove("rp");
      for (const key of ["follow", "focus", "empty", "aside", "activity", "waiting", "live"]) delete shell.dataset[key];
      delete main.dataset.joined;
      main.replaceChildren();
    },
  };
}
