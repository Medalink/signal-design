import { fileURLToPath } from "node:url";

export const page = "decor-voice";

const API = fileURLToPath(new URL("../../src/js/index.js", import.meta.url)).replace(/\\/g, "/");
const VERSIONS = ["envelope", "scope", "segments", "loudness", "memo", "waves", "strata", "words", "trail", "skyline"];
const BUSY = " (busy host; the job re-runs on a fresh page)";
const GROUP = "scope";
const SILENT_FRACTION = 0.12;
const SILENT_EXTENT = 0.3;
const FED_FRACTION = 0.2;
const FED_EXTENT = 0.6;
const TALL = 0.3;
const FILL_ALPHA = [8, 60];
const EDGE_ALPHA = 200;

const install = (page, api) =>
  page.evaluate(async ({ api }) => {
    const { decorLevel, DECOR_VOICES } = await import(api);
    const feeds = new Map();
    const readings = new Map();
    const events = [];
    const listener = (event) => events.push({ tile: event.target.closest("[data-decor-voice]")?.dataset.decorVoice, who: event.target.dataset.who, state: event.detail.state });
    document.addEventListener("sd:talker", listener);
    const canvasOf = (host) => host.querySelector(":scope > canvas.sd-decor");
    const sample = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const V = {
      voices: DECOR_VOICES,
      events,
      host: (tile, who) => document.querySelector(`#decor-voice-grid [data-decor-voice="${tile}"] [data-who="${who}"]`),
      feed(host, ms = Infinity) {
        V.stop(host);
        const start = performance.now();
        let count = 0;
        const send = (t) => {
          const peak = 0.55 + 0.4 * Math.abs(Math.sin(t * 0.023));
          decorLevel(host, peak, peak * 0.6);
          readings.set(host, ++count);
        };
        const tick = () => {
          const t = performance.now() - start;
          if (t > ms) return V.stop(host);
          send(t);
          feeds.set(host, requestAnimationFrame(tick));
        };
        send(0);
        feeds.set(host, requestAnimationFrame(tick));
      },
      readings: (host) => readings.get(host) ?? 0,
      stop(host) {
        cancelAnimationFrame(feeds.get(host));
        feeds.delete(host);
      },
      stopAll() {
        for (const host of [...feeds.keys()]) V.stop(host);
      },
      until: (test, timeout) =>
        new Promise((resolve) => {
          const start = performance.now();
          const step = () => {
            const value = test();
            if (value) return resolve(value);
            if (performance.now() - start > timeout) return resolve(null);
            requestAnimationFrame(step);
          };
          step();
        }),
      stats(host, floor = 8) {
        const canvas = canvasOf(host);
        const w = canvas.width;
        const h = canvas.height;
        const data = canvas.getContext("2d").getImageData(0, 0, w, h).data;
        const x0 = Math.floor(w * 0.55);
        const lo = new Array(10).fill(h);
        const hi = new Array(10).fill(-1);
        const top = new Set();
        let count = 0;
        let first = h;
        let last = -1;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] <= floor) continue;
            const s = Math.min(9, Math.floor((x / w) * 10));
            if (y < lo[s]) lo[s] = y;
            if (y > hi[s]) hi[s] = y;
            if (x >= x0) {
              count++;
              if (y < first) first = y;
              if (y > last) last = y;
            }
            if (y < 2) top.add(s);
          }
        return { fraction: count / ((w - x0) * h), extent: last < 0 ? 0 : (last - first + 1) / h, slices: lo.map((l, s) => (hi[s] < 0 ? 0 : (hi[s] - l + 1) / h)), top: top.size };
      },
      edge(host) {
        const canvas = canvasOf(host);
        const w = canvas.width;
        const h = canvas.height;
        const columns = Math.max(1, Math.round(2 * (canvas.width / canvas.getBoundingClientRect().width)));
        const data = canvas.getContext("2d").getImageData(0, 0, columns, h).data;
        let max = 0;
        let min = 255;
        for (let y = Math.floor(h * 0.2); y < Math.floor(h * 0.8); y++)
          for (let x = 0; x < columns; x++) {
            const a = data[(y * columns + x) * 4 + 3];
            max = Math.max(max, a);
            min = Math.min(min, a);
          }
        return { max, min, w };
      },
      pixel(host, at = 0.5) {
        const canvas = canvasOf(host);
        const x = Math.floor(canvas.width * at);
        const [r, g, b, a] = canvas.getContext("2d").getImageData(x, 0, 1, 1).data;
        return { r, g, b, a };
      },
      rgb(css) {
        const probe = document.createElement("i");
        probe.style.color = css;
        document.body.append(probe);
        const computed = getComputedStyle(probe).color;
        probe.remove();
        sample.fillStyle = "#000";
        sample.fillStyle = computed;
        sample.clearRect(0, 0, 1, 1);
        sample.fillRect(0, 0, 1, 1);
        const [r, g, b] = sample.getImageData(0, 0, 1, 1).data;
        return { r, g, b };
      },
      state: (host) => host.getAttribute("data-sd-talker"),
      painted: () => [...document.querySelectorAll("#decor-voice-grid canvas.sd-decor")].filter((canvas) => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 0)).length,
      dispose() {
        V.stopAll();
        document.removeEventListener("sd:talker", listener);
        delete window.__voiceCheck;
      },
    };
    window.__voiceCheck = V;
  }, { api });

/** The ten voice versions paint when fed and rest on a baseline when not, a burst arrives at the right edge, one row per group holds the floor and shows it, and reduced motion draws nothing. */
export default async function checkDecorVoice(page, where, fail) {
  const at = `${where} decor voice`;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const api = `${new URL(page.url()).origin}/@fs/${API}`;
  const size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: 2800 });
  try {
    await install(page, api);
    await run(page, at, fail);
  } finally {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => {
      window.__voiceCheck?.dispose();
      for (const host of document.querySelectorAll("#decor-voice-grid [data-sd-decor]")) host.style.removeProperty("--sd-decor-highlight");
      document.querySelector("#decor-voice-probe")?.remove();
    });
    await page.evaluate(() => {
      const input = document.getElementById("decor-voice-tempo");
      input.value = "1";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.locator('#decor-voice-signal button[value="conversation"]').click();
    await page.setViewportSize(size);
  }
  if (errors.length) fail(at, `page errors: ${errors.slice(0, 3).join("; ")}`);
}

async function run(page, at, fail) {
  const V = (fn, arg) => page.evaluate(fn, arg);

  const layout = await V(() =>
    [...document.querySelectorAll("#decor-voice-grid [data-decor-voice]")].map((tile) => {
      const hosts = [...tile.querySelectorAll("[data-sd-decor]")];
      return { name: tile.dataset.decorVoice, kinds: hosts.map((host) => host.dataset.sdDecor).join(), versions: hosts.map((host) => host.dataset.sdDecorVoice).join(), groups: new Set(hosts.map((host) => host.closest("[data-sd-decor-group]")?.dataset.sdDecorGroup)).size, count: hosts.length };
    }),
  );
  if (layout.map((tile) => tile.name).join() !== VERSIONS.join()) fail(at, `the grid shows ${layout.map((tile) => tile.name).join()} (want ${VERSIONS.join()})`);
  for (const tile of layout) if (tile.count !== 3 || tile.groups !== 1 || tile.kinds !== "voice,voice,voice" || tile.versions !== `${tile.name},${tile.name},${tile.name}`) fail(at, `${tile.name} is not three voice rows of one version in one group: ${JSON.stringify(tile)}`);
  const exported = await V(() => window.__voiceCheck.voices.join());
  if (exported !== VERSIONS.join()) fail(at, `DECOR_VOICES is ${exported} (want ${VERSIONS.join()})`);

  await page.locator('#decor-voice-signal button[value="silent"]').click();
  await V(() => {
    const input = document.getElementById("decor-voice-tempo");
    input.value = "3";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  await checkTalker(page, at, fail, V);

  await V(() => document.querySelectorAll("#decor-voice-grid [data-sd-decor]").forEach((host) => host.setAttribute("data-sd-decor-talker", "off")));
  const quiet = (limit) =>
    V(
      ({ versions, fraction, extent, limit }) =>
        window.__voiceCheck.until(() => {
          const rows = versions.map((name) => ({ name, ...window.__voiceCheck.stats(window.__voiceCheck.host(name, 0)) }));
          return rows.every((row) => row.fraction <= fraction && row.extent <= extent) ? rows : null;
        }, limit),
      { versions: VERSIONS, fraction: SILENT_FRACTION, extent: SILENT_EXTENT, limit },
    );
  const resting = await quiet(15000);
  if (!resting) {
    const rows = await V((versions) => versions.map((name) => ({ name, ...window.__voiceCheck.stats(window.__voiceCheck.host(name, 0)) })), VERSIONS);
    const loud = rows.filter((row) => row.fraction > SILENT_FRACTION || row.extent > SILENT_EXTENT);
    fail(at, `in silence ${loud.map((row) => `${row.name} painted ${Math.round(row.fraction * 100)}% of its arrival half, ${Math.round(row.extent * 100)}% tall`).join("; ")} (want a baseline: at most ${SILENT_FRACTION * 100}% and ${SILENT_EXTENT * 100}% tall)${BUSY}`);
  }

  const first = await V(
    ({ ms, tall }) => {
      const check = window.__voiceCheck;
      const host = check.host("envelope", 0);
      check.feed(host, 120);
      return check.until(() => {
        const slices = check.stats(host).slices;
        return slices[9] >= tall ? slices : null;
      }, ms);
    },
    { ms: 6000, tall: TALL },
  );
  if (!first) {
    const count = await V(() => window.__voiceCheck.readings(window.__voiceCheck.host("envelope", 0)));
    fail(at, `a 120ms burst (${count} ${count === 1 ? "reading" : "readings"} fed) painted nothing at the arrival edge${BUSY}`);
  } else if (first.slice(5, 8).some((extent) => extent >= TALL)) fail(at, `a burst first appeared away from the right edge (slice heights ${first.map((extent) => extent.toFixed(2)).join(" ")}); the default direction is right to left`);

  await V(({ versions }) => versions.forEach((name) => window.__voiceCheck.feed(window.__voiceCheck.host(name, 0))), { versions: VERSIONS });
  const spread = await V(
    ({ versions, fraction, extent, tall, ms }) =>
      window.__voiceCheck.until(() => {
        const rows = versions.map((name) => ({ name, ...window.__voiceCheck.stats(window.__voiceCheck.host(name, 0)) }));
        return rows.every((row) => row.fraction >= fraction && row.extent >= extent && row.slices.slice(3).filter((height) => height >= tall).length >= 5) ? rows : null;
      }, ms),
    { versions: VERSIONS, fraction: FED_FRACTION, extent: FED_EXTENT, tall: TALL, ms: 15000 },
  );
  if (!spread) {
    const rows = await V((versions) => versions.map((name) => ({ name, ...window.__voiceCheck.stats(window.__voiceCheck.host(name, 0)) })), VERSIONS);
    const thin = rows.filter((row) => row.fraction < FED_FRACTION || row.extent < FED_EXTENT || row.slices.slice(3).filter((height) => height >= TALL).length < 5);
    fail(at, `fed at a steady level, ${thin.map((row) => `${row.name} painted ${Math.round(row.fraction * 100)}% of its arrival half, ${Math.round(row.extent * 100)}% tall, ${row.slices.slice(3).filter((height) => height >= TALL).length} of 7 slices`).join("; ")} (want ${FED_FRACTION * 100}%, ${FED_EXTENT * 100}% tall and 5 of 7 slices)${BUSY}`);
  }

  await V(() => window.__voiceCheck.stopAll());
  const stopped = await quiet(15000);
  if (!stopped) fail(at, `after its feed stopped a voice row kept drawing past the hold and the time it takes the history to leave the row${BUSY}`);

  await checkUngrouped(page, at, fail, V);
  await checkReducedMotion(page, at, fail, V);
}

async function checkTalker(page, at, fail, V) {
  const tile = GROUP;
  const settle = await V(
    ({ tile }) => window.__voiceCheck.until(() => [0, 1, 2].every((who) => !window.__voiceCheck.state(window.__voiceCheck.host(tile, who))), 16000),
    { tile },
  );
  if (!settle) fail(at, `the ${tile} group still showed a talker 16 s after the page stopped feeding${BUSY}`);
  await V(({ tile }) => {
    window.__voiceCheck.kept = window.__voiceCheck.host(tile, 0).querySelector(":scope > canvas.sd-decor");
    window.__voiceCheck.events.length = 0;
    window.__voiceCheck.feed(window.__voiceCheck.host(tile, 0));
  }, { tile });
  const active = await V(
    ({ tile }) =>
      window.__voiceCheck.until(() => {
        const [a, b, c] = [0, 1, 2].map((who) => window.__voiceCheck.state(window.__voiceCheck.host(tile, who)));
        return a === "active" ? { a, b, c } : null;
      }, 9000),
    { tile },
  );
  if (!active) fail(at, `a row fed a steady level did not become the active talker${BUSY}`);
  else if (active.b || active.c) fail(at, `with one row speaking the others showed data-sd-talker ${active.b ?? "none"} and ${active.c ?? "none"} (want none)`);
  const heard = await V(() => window.__voiceCheck.events.filter((event) => event.who === "0").map((event) => event.state).join());
  if (!heard.startsWith("active")) fail(at, `the first sd:talker event on the speaking row said ${heard || "nothing"} (want active)`);
  await page.waitForTimeout(900);

  const fill = await V(({ tile }) => {
    const check = window.__voiceCheck;
    const speaking = check.host(tile, 0);
    const idle = check.host(tile, 2);
    return { speaking: check.stats(speaking).top, idle: check.stats(idle).top, pixel: check.pixel(speaking), accent: check.rgb(getComputedStyle(speaking).getPropertyValue("--who")) };
  }, { tile });
  if (fill.speaking < 9 || fill.idle > 1) fail(at, `the fill painted ${fill.speaking} of 10 top-edge slices on the active row and ${fill.idle} on a silent one (want 9 or more, and at most 1)`);
  if (fill.pixel.a < FILL_ALPHA[0] || fill.pixel.a > FILL_ALPHA[1]) fail(at, `the fill's alpha is ${fill.pixel.a} (want ${FILL_ALPHA[0]} to ${FILL_ALPHA[1]}, a toned down tint)`);
  const off = Math.max(Math.abs(fill.pixel.r - fill.accent.r), Math.abs(fill.pixel.g - fill.accent.g), Math.abs(fill.pixel.b - fill.accent.b));
  if (off > 24) fail(at, `the fill is rgb(${fill.pixel.r}, ${fill.pixel.g}, ${fill.pixel.b}), not the row's own color rgb(${fill.accent.r}, ${fill.accent.g}, ${fill.accent.b}) by default`);

  const names = await V(({ tile }) => {
    const check = window.__voiceCheck;
    const chroma = (row) => {
      const { r, g, b } = check.rgb(getComputedStyle(row).color);
      return Math.max(r, g, b) - Math.min(r, g, b);
    };
    return { active: chroma(check.host(tile, 0)), idle: chroma(check.host(tile, 2)) };
  }, { tile });
  if (names.active < 40 || names.idle > 12) fail(at, `inside a group the active row's name has color ${names.active} and an idle row's ${names.idle} (want at least 40 and at most 12)`);

  const before = await V(({ tile }) => window.__voiceCheck.edge(window.__voiceCheck.host(tile, 0)), { tile });
  if (before.max > 80) fail(at, `the active row's left edge is painted by default (alpha ${before.max}); the left edge is off by default`);
  await V(({ tile }) => window.__voiceCheck.host(tile, 0).setAttribute("data-sd-decor-edge", "on"), { tile });
  const lit = await V(({ tile, min }) => window.__voiceCheck.until(() => (window.__voiceCheck.edge(window.__voiceCheck.host(tile, 0)).min >= min ? true : null), 4000), { tile, min: EDGE_ALPHA });
  if (!lit) fail(at, `data-sd-decor-edge="on" left the active row's left edge unpainted (alpha ${(await V(({ tile }) => window.__voiceCheck.edge(window.__voiceCheck.host(tile, 0)).min, { tile }))}, want ${EDGE_ALPHA})${BUSY}`);
  await V(({ tile }) => window.__voiceCheck.host(tile, 0).removeAttribute("data-sd-decor-edge"), { tile });
  const gone = await V(({ tile }) => window.__voiceCheck.until(() => (window.__voiceCheck.edge(window.__voiceCheck.host(tile, 0)).max <= 80 ? true : null), 4000), { tile });
  if (!gone) fail(at, `removing data-sd-decor-edge left the left edge painted${BUSY}`);

  await V(({ tile }) => {
    const host = window.__voiceCheck.host(tile, 0);
    host.style.setProperty("--sd-decor-highlight", "rgb(255, 0, 0)");
    host.setAttribute("data-sd-decor-highlight", "custom");
  }, { tile });
  const custom = await V(
    ({ tile }) =>
      window.__voiceCheck.until(() => {
        const { r, g, b, a } = window.__voiceCheck.pixel(window.__voiceCheck.host(tile, 0));
        return a > 8 && r > 200 && g < 50 && b < 50 ? { r, g, b, a } : null;
      }, 4000),
    { tile },
  );
  if (!custom) {
    const now = await V(({ tile }) => window.__voiceCheck.pixel(window.__voiceCheck.host(tile, 0)), { tile });
    fail(at, `data-sd-decor-highlight="custom" with --sd-decor-highlight: rgb(255, 0, 0) painted rgb(${now.r}, ${now.g}, ${now.b}) at alpha ${now.a}${BUSY}`);
  }
  await V(({ tile }) => {
    const host = window.__voiceCheck.host(tile, 0);
    host.style.removeProperty("--sd-decor-highlight");
    host.removeAttribute("data-sd-decor-highlight");
  }, { tile });

  await V(({ tile }) => window.__voiceCheck.feed(window.__voiceCheck.host(tile, 1), 400), { tile });
  const interjection = await V(
    ({ tile }) =>
      new Promise((resolve) => {
        const check = window.__voiceCheck;
        const speaking = check.host(tile, 0);
        const other = check.host(tile, 1);
        const start = performance.now();
        const seen = { held: true, took: false, seenOther: 0, fill: true };
        const step = () => {
          if (check.state(speaking) !== "active") seen.held = false;
          if (check.state(other) === "active") seen.took = true;
          seen.seenOther = Math.max(seen.seenOther, Math.max(...check.stats(other).slices));
          if (check.stats(speaking).top < 9) seen.fill = false;
          if (performance.now() - start > 1600) return resolve(seen);
          requestAnimationFrame(step);
        };
        step();
      }),
    { tile },
  );
  if (!interjection.held) fail(at, `a 0.4 s burst from another row took the active talker away from the row that was speaking${BUSY}`);
  if (interjection.took) fail(at, "a 0.4 s burst from another row became the active talker");
  if (interjection.seenOther < TALL) fail(at, `during the burst the interjecting row's waveform reached ${interjection.seenOther.toFixed(2)} of its height (want ${TALL}: the waveforms stay visible)${BUSY}`);
  if (!interjection.fill) fail(at, `the speaking row's fill dropped while the other row interjected${BUSY}`);

  await V(({ tile }) => {
    window.__voiceCheck.events.length = 0;
    window.__voiceCheck.stop(window.__voiceCheck.host(tile, 0));
    window.__voiceCheck.feed(window.__voiceCheck.host(tile, 1));
  }, { tile });
  const takeover = await V(
    ({ tile }) =>
      window.__voiceCheck.until(() => {
        const [a, b] = [0, 1].map((who) => window.__voiceCheck.state(window.__voiceCheck.host(tile, who)));
        return b === "active" && a === "recent" ? { a, b } : null;
      }, 12000),
    { tile },
  );
  if (!takeover) fail(at, `a sustained takeover did not leave the first speaker recent while the second was active (${await V(({ tile }) => [0, 1].map((who) => window.__voiceCheck.state(window.__voiceCheck.host(tile, who)) ?? "none").join(" then "), { tile })})${BUSY}`);
  const cleared = await V(({ tile }) => window.__voiceCheck.until(() => (!window.__voiceCheck.state(window.__voiceCheck.host(tile, 0)) ? true : null), 14000), { tile });
  if (!cleared) fail(at, `the first speaker's recent state never cleared${BUSY}`);
  const order = await V(() => window.__voiceCheck.events.map((event) => `${event.who}:${event.state}`).join());
  if (!/0:recent,.*0:idle/.test(order) || !order.includes("1:active")) fail(at, `the sd:talker events after a takeover were ${order} (want 1:active and 0:recent then 0:idle)`);
  const same = await V(({ tile }) => window.__voiceCheck.host(tile, 0).querySelector(":scope > canvas.sd-decor") === window.__voiceCheck.kept, { tile });
  if (!same) fail(at, "the talker changes replaced the row's canvas, so the engine's own attribute write remounted it");
  await V(() => window.__voiceCheck.stopAll());
}

async function checkUngrouped(page, at, fail, V) {
  await V(() => {
    const stage = document.createElement("div");
    stage.id = "decor-voice-probe";
    stage.style.cssText = "position:fixed;left:0;bottom:0;width:300px;z-index:9999;background:var(--sd-tone-1)";
    const host = document.createElement("button");
    host.type = "button";
    host.className = "sd-roster-row";
    host.setAttribute("style", "--who: var(--sd-accent)");
    host.setAttribute("data-sd-decor", "voice");
    host.setAttribute("data-sd-decor-tempo", "3");
    host.innerHTML = '<span class="sd-roster-name">probe</span>';
    stage.append(host);
    document.body.append(stage);
  });
  const mounted = await V(() => window.__voiceCheck.until(() => document.querySelector("#decor-voice-probe [data-sd-decor] > canvas.sd-decor"), 4000).then(Boolean));
  if (!mounted) return fail(at, "a voice row added to the page was not mounted");
  const out = await V(
    ({ fed }) =>
      new Promise((resolve) => {
        const check = window.__voiceCheck;
        const host = document.querySelector("#decor-voice-probe [data-sd-decor]");
        check.feed(host);
        let state = null;
        const start = performance.now();
        const step = () => {
          state = state ?? check.state(host);
          if (performance.now() - start > fed) return resolve({ state, stats: check.stats(host) });
          requestAnimationFrame(step);
        };
        step();
      }),
    { fed: 3000 },
  );
  if (out.state) fail(at, `a voice row in no group was marked data-sd-talker ${out.state}`);
  if (out.stats.extent < FED_EXTENT) fail(at, `a voice row in no group painted ${Math.round(out.stats.extent * 100)}% of its height when fed (want at least ${FED_EXTENT * 100}%, full strength)${BUSY}`);
  await V(() => {
    window.__voiceCheck.stopAll();
    document.querySelector("#decor-voice-probe").remove();
  });
}

async function checkReducedMotion(page, at, fail, V) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const hidden = await V(() => window.__voiceCheck.until(() => [...document.querySelectorAll("#decor-voice-grid canvas.sd-decor")].every((canvas) => getComputedStyle(canvas).display === "none"), 4000));
  if (!hidden) fail(at, "under reduced motion a voice canvas was still displayed");
  const tile = "strata";
  await V(({ tile }) => window.__voiceCheck.feed(window.__voiceCheck.host(tile, 0)), { tile });
  const talker = await V(({ tile }) => window.__voiceCheck.until(() => window.__voiceCheck.state(window.__voiceCheck.host(tile, 0)) === "active", 12000).then(Boolean), { tile });
  if (!talker) fail(at, `under reduced motion a fed row did not become the active talker; data-sd-talker still marks it${BUSY}`);
  await page.waitForTimeout(500);
  const painted = await V(() => window.__voiceCheck.painted());
  if (painted) fail(at, `under reduced motion ${painted} voice canvases held paint (want none)`);
  await V(() => window.__voiceCheck.stopAll());
  await page.emulateMedia({ reducedMotion: "no-preference" });
}
