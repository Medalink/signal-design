export const SKY_BRIDGE = "http://127.0.0.1:47321";
const PROBE_MS = 1500;
const OS_PEN_QUIET_MS = 500;
const ASPECT_DRIFT = 0.02;
const RESIZE_SETTLE_MS = 250;
const TIP = 1;
const LOWER_BARREL = 2;
const POINTER_ERASER = 32;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function penFromPointer(event) {
  if (event.pointerType !== "pen") return null;
  return { pressure: event.pressure, tiltX: event.tiltX || 0, tiltY: event.tiltY || 0 };
}

export const penOrbits = (event) => event.pointerType === "pen" && (event.button === 5 || (event.buttons & POINTER_ERASER) !== 0);

export function coalesced(event) {
  const list = event.getCoalescedEvents?.();
  return list?.length ? list : [event];
}

export function penReading(pen) {
  return `Pen ${Math.round(pen.pressure * 100)}% · Tilt ${Math.round(pen.tiltX)}°/${Math.round(pen.tiltY)}°`;
}

function sampleMode(sample) {
  if (sample.eraser || (sample.buttons & LOWER_BARREL)) return "orbit";
  return (sample.buttons & TIP) || sample.pressure > 0.01 ? "draw" : "hover";
}

export function createSkyBridge({ surface, pen, onPhase, onReady, onAction }) {
  let phase = "off";
  let source = null;
  let aspect = 0;
  let mode = "away";
  let liveAt = -Infinity;
  let resizeTimer = 0;

  const focused = () => document.visibilityState === "visible" && document.hasFocus();
  const currentAspect = () => surface.clientWidth / Math.max(1, surface.clientHeight);

  function setPhase(next, detail) {
    phase = next;
    onPhase(next, detail);
  }

  function release() {
    if (mode === "draw") pen.up();
    else if (mode === "orbit") pen.orbitEnd();
    if (mode !== "away") pen.leave();
    mode = "away";
  }

  function close() {
    if (source) {
      source.close();
      source = null;
    }
    release();
  }

  function sample(data) {
    liveAt = performance.now();
    const rect = surface.getBoundingClientRect();
    const x = rect.left + data.u * rect.width;
    const y = rect.top + data.v * rect.height;
    const reading = { pressure: data.pressure, tiltX: data.tiltX, tiltY: data.tiltY };
    const next = sampleMode(data);
    if (next !== mode) {
      if (mode === "draw") pen.up();
      else if (mode === "orbit") pen.orbitEnd();
      if (next === "draw") pen.down(x, y, reading, liveAt);
      else if (next === "orbit") pen.orbitStart(x, y);
      mode = next;
    } else if (next === "draw") pen.move(x, y, reading, liveAt);
    else if (next === "orbit") pen.orbitMove(x, y);
    pen.hover(x, y, reading);
  }

  function listen(name, handle) {
    source.addEventListener(name, (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      handle(data ?? {});
    });
  }

  function open() {
    aspect = currentAspect();
    source = new EventSource(`${SKY_BRIDGE}/events?aspect=${aspect.toFixed(4)}`);
    setPhase("streaming");
    listen("ready", (data) => onReady(data));
    listen("sample", sample);
    listen("action", (data) => onAction(String(data.source ?? ""), Number(data.delta) || 0));
    listen("leave", release);
    source.onerror = () => {
      close();
      setPhase("off", "lost");
    };
  }

  function pause() {
    if (phase !== "streaming") return;
    close();
    setPhase("paused");
  }

  function resume() {
    if (phase === "paused" && focused()) open();
  }

  async function attach() {
    if (phase !== "off") return;
    if (!LOOPBACK.has(location.hostname)) {
      setPhase("off", "remote");
      return;
    }
    setPhase("probing");
    let status = null;
    try {
      const reply = await fetch(`${SKY_BRIDGE}/status`, { cache: "no-store", signal: AbortSignal.timeout(PROBE_MS) });
      if (reply.ok) status = await reply.json();
    } catch {
      status = null;
    }
    if (phase !== "probing") return;
    if (!status) {
      setPhase("off", "unreachable");
      return;
    }
    onReady(status);
    if (focused()) open();
    else setPhase("paused");
  }

  function detach() {
    clearTimeout(resizeTimer);
    close();
    setPhase("off");
  }

  function resized() {
    if (phase !== "streaming") return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (phase !== "streaming" || Math.abs(currentAspect() - aspect) / aspect <= ASPECT_DRIFT) return;
      close();
      open();
    }, RESIZE_SETTLE_MS);
  }

  addEventListener("blur", pause);
  addEventListener("focus", resume);
  document.addEventListener("visibilitychange", () => (document.visibilityState === "visible" ? resume() : pause()));

  return {
    get phase() { return phase; },
    attached: () => phase !== "off",
    toggle: () => (phase === "off" ? attach() : detach()),
    resized,
    ownsPen: () => performance.now() - liveAt < OS_PEN_QUIET_MS,
  };
}
