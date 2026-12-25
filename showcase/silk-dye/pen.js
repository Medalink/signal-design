export const SKY_BRIDGE = "http://127.0.0.1:47321";
const PROBE_MS = 1500;
const OS_PEN_QUIET_MS = 500;
const ASPECT_DRIFT = 0.02;
const RESIZE_SETTLE_MS = 250;
const TIP = 1;
const LOWER_BARREL = 2;
const BARRELS = 6;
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
  if ((sample.buttons & LOWER_BARREL) || (sample.eraser && (sample.buttons & BARRELS))) return "orbit";
  return (sample.buttons & TIP) || sample.pressure > 0.01 ? "draw" : "hover";
}

const finiteOr0 = (value) => (Number.isFinite(value) ? value : 0);

export function createSkyBridge({ surface, pen, onPhase, onReady, onAction }) {
  let phase = "off";
  let source = null;
  let incoming = null;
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
    incoming?.close();
    incoming = null;
    source?.close();
    source = null;
    release();
  }

  function sample(data) {
    if (!Number.isFinite(data.u) || !Number.isFinite(data.v)) return;
    liveAt = performance.now();
    const rect = surface.getBoundingClientRect();
    const x = rect.left + data.u * rect.width;
    const y = rect.top + data.v * rect.height;
    const reading = { pressure: finiteOr0(data.pressure), tiltX: finiteOr0(data.tiltX), tiltY: finiteOr0(data.tiltY) };
    const next = sampleMode({ eraser: data.eraser, buttons: data.buttons, pressure: reading.pressure });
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

  function open() {
    aspect = currentAspect();
    const stream = new EventSource(`${SKY_BRIDGE}/events?aspect=${aspect.toFixed(4)}`);
    if (source) {
      incoming?.close();
      incoming = stream;
    } else source = stream;
    const listen = (name, handle) => stream.addEventListener(name, (event) => {
      if (stream !== source) return;
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      handle(data ?? {});
    });
    stream.addEventListener("ready", () => {
      if (stream !== incoming) return;
      source.close();
      source = stream;
      incoming = null;
    });
    listen("ready", (data) => onReady(data));
    listen("sample", sample);
    listen("action", (data) => onAction(String(data.source ?? ""), Number(data.delta) || 0));
    listen("leave", release);
    stream.onerror = () => {
      if (stream === incoming) {
        stream.close();
        incoming = null;
        return;
      }
      close();
      setPhase("off", "lost");
    };
    setPhase("streaming");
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

  function reopen() {
    if (phase !== "streaming") return;
    if (mode === "draw" || mode === "orbit") {
      resizeTimer = setTimeout(reopen, RESIZE_SETTLE_MS);
      return;
    }
    const next = currentAspect();
    if (!Number.isFinite(next) || next <= 0 || Math.abs(next - aspect) / aspect <= ASPECT_DRIFT) return;
    open();
  }

  function resized() {
    if (phase !== "streaming") return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(reopen, RESIZE_SETTLE_MS);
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
