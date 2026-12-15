export function liveFeed({ el, shell, live, signal, begin, receive, wait, transport, onStop }) {
  const switches = [el("live"), el("history-live")];
  const position = el("live-position");
  const demo = el("demo");
  const notice = el("demo-notice");
  let canDemo = false, running = false;
  let connection, buffered, paused = false, lastId;

  function showDemo() {
    demo.hidden = !live.demo || (!canDemo && !running);
    demo.disabled = running || paused;
    demo.classList.toggle("sd-btn-primary", !demo.disabled);
    if (live.demoHint) demo.dataset.sdTip = paused ? "Resume Live to run a demo" : live.demoHint;
    el("demo-label").textContent = running ? "Running…" : "Run demo";
  }

  async function startDemo() {
    if (!connection || !canDemo || running || paused) return;
    const request = connection.signal;
    notice.textContent = "";
    running = true;
    showDemo();
    try {
      await live.demo(request);
    } catch (error) {
      if (!request.aborted) notice.textContent = error.message || "Demo unavailable. Try again.";
    } finally {
      if (!request.aborted) {
        running = false;
        showDemo();
      }
    }
  }

  function state(active) {
    shell.toggleAttribute("data-live", active);
    position.hidden = !active;
    position.textContent = active ? paused ? "Paused" : "Following" : "";
    for (const input of switches) input.checked = active;
    showDemo();
    transport();
  }

  function stop(message, leaving = false) {
    if (!connection) return;
    connection.abort();
    connection = buffered = lastId = undefined;
    paused = running = canDemo = false;
    notice.textContent = "";
    wait(null);
    state(false);
    if (!leaving) onStop?.();
    if (message) {
      el("status").textContent = message;
      el("status").hidden = false;
    }
  }

  function show(update) {
    if (canDemo !== (update.canDemo === true)) {
      canDemo = update.canDemo === true;
      showDemo();
    }
    if ("status" in update) {
      wait(update);
    } else {
      if (!update.id || !update.run?.tokens?.length) throw new Error("The live feed did not supply a run ID and tokens.");
      notice.textContent = "";
      receive(update.run, lastId !== update.id);
      lastId = update.id;
    }
  }

  async function start() {
    if (connection || signal.aborted) return;
    begin();
    connection = new AbortController();
    const request = connection.signal;
    state(true);
    wait({ status: "Connecting", detail: live.label });
    try {
      for await (const update of live.connect(request)) {
        if (request.aborted) return;
        if (paused) buffered = update;
        else show(update);
      }
      if (!request.aborted) stop("Live feed ended.");
    } catch (error) {
      if (!request.aborted) stop(error.message || "Live feed unavailable.");
    }
  }

  function hold(value = true) {
    if (!connection || paused === value || shell.hasAttribute("data-waiting")) return;
    paused = value;
    state(true);
    if (!paused && buffered) {
      try {
        show(buffered);
      } catch (error) {
        stop(error.message);
      }
      buffered = undefined;
    }
  }

  if (live) {
    demo.onclick = startDemo;
    if (live.demoHint) demo.setAttribute("aria-description", live.demoHint);
    const title = "Live · " + live.label;
    el("live-label").textContent = title;
    el("live").setAttribute("aria-label", title);
    el("live").parentElement.dataset.sdTip = live.label;
    for (const input of switches) {
      input.parentElement.hidden = false;
      input.checked = false;
      input.onchange = () => {
        if (input.checked) start();
        else stop();
      };
    }
    el("stop-live").onclick = () => {
      stop();
      el("live").focus({ preventScroll: true });
    };
    window.addEventListener("pagehide", () => stop(), { signal });
    signal.addEventListener("abort", () => stop(), { once: true });
  }
  return {
    get active() { return !!connection; },
    get paused() { return paused; },
    hold, stop: () => stop(undefined, true),
  };
}
