import { clamp, count, field, fixed, missingBefore, percent, piece } from "./format.js";

export function slider(node, size, value, choose) {
  const move = event => {
    const rect = node.getBoundingClientRect();
    const i = clamp(Math.floor((event.clientX - rect.left) / rect.width * size()), 0, size() - 1);
    if (i !== value()) choose(i);
  };
  node.onpointerdown = event => {
    if (event.button !== 0) return;
    node.setPointerCapture(event.pointerId);
    move(event);
  };
  node.onpointermove = event => {
    if (node.hasPointerCapture(event.pointerId)) move(event);
  };
  node.onkeydown = event => {
    const keys = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -size(), End: size() };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    choose(value() + keys[event.key]);
  };
}

export function timeline(el, seek, signal) {
  const strip = el("tokens");
  const scrub = el("scrub");
  const speed = el("speed");
  let tokens = [], index = 0, start = 0, unit, bins, current, windows;
  const position = i => windows ? i + 1 : tokens[i].step;
  const bin = i => Math.floor(i * bins / tokens.length);
  const active = () => strip.children[index - start];

  function center() {
    const element = active();
    if (!element || signal.aborted) return;
    const target = element.getBoundingClientRect();
    strip.scrollLeft += target.left - strip.getBoundingClientRect().left + (target.width - strip.clientWidth) / 2;
  }

  function windowAt(i) {
    start = Math.max(0, Math.min(i - 80, tokens.length - 161));
    const hadFocus = strip.contains(document.activeElement);
    strip.replaceChildren(...tokens.slice(start, start + 161).map(({ text, step }, n) => {
      const button = field("button");
      const key = start + n;
      button.tabIndex = -1;
      if (!windows && missingBefore(tokens, key)) {
        button.dataset.gap = "";
        button.append(field("span", "… "));
      }
      if (text.startsWith(" ")) button.append(field("span", "·"));
      button.append(piece(text));
      button.setAttribute("aria-label", `${windows ? "Window ID" : unit} ${step}, ${piece(text)}`);
      button.onclick = () => seek(key);
      return button;
    }));
    if (hadFocus) active()?.focus({ preventScroll: true });
  }

  function set(run, initial) {
    tokens = run.tokens;
    index = initial;
    current = -1;
    scrub.replaceChildren();
    el("position").replaceChildren();
    if (!tokens.length) return strip.replaceChildren();
    windows = run.windows;
    unit = windows ? "Window" : "Token";
    strip.setAttribute("aria-label", run.windows ? "Route windows" : "Output tokens");
    scrub.setAttribute("aria-label", "Seek to " + unit.toLowerCase());
    el("forward").setAttribute("aria-label", "Next " + unit.toLowerCase());
    el("back").setAttribute("aria-label", "Previous " + unit.toLowerCase());
    for (const option of speed.options) {
      if (option.value === "0") option.disabled = !run.timed;
      else option.textContent = option.value + (run.windows ? " win/s" : " tok/s");
    }
    if (speed.selectedOptions[0]?.disabled) speed.value = "4";
    bins = Math.min(480, tokens.length);
    const samples = Array.from({ length: bins }, () => ({ peak: null, gap: false }));
    for (const [i, token] of tokens.entries()) {
      const sample = samples[bin(i)];
      if (token.stepMs != null) sample.peak = Math.max(sample.peak ?? 0, token.stepMs);
      sample.gap ||= !windows && missingBefore(tokens, i);
    }
    const peak = Math.max(1, ...samples.map(s => s.peak));
    scrub.replaceChildren(...samples.map(s => {
      const bar = field("i", null, "rp-sample");
      bar.style.setProperty("--duration", s.peak == null ? "22%" : percent(Math.max(.08, s.peak / peak * .88)));
      bar.toggleAttribute("data-gap", s.gap);
      return bar;
    }));
    scrub.setAttribute("aria-valuemin", position(0));
    scrub.setAttribute("aria-valuemax", position(tokens.length - 1));
    windowAt(index);
  }

  function update(i) {
    const previous = active();
    if (previous) {
      previous.tabIndex = -1;
      previous.removeAttribute("aria-current");
    }
    index = i;
    if ((start && i < start + 20) || (start + 161 < tokens.length && i > start + 140) || !active()) windowAt(i);
    const token = tokens[i];
    active().tabIndex = 0;
    active().setAttribute("aria-current", "true");
    center();
    const next = bin(i);
    if (current !== next) {
      for (let n = Math.max(0, Math.min(current, next)); n <= Math.max(current, next); n++) {
        const sample = scrub.children[n];
        sample.toggleAttribute("data-past", n < next);
        if (n === next) sample.setAttribute("aria-current", "true");
        else sample.removeAttribute("aria-current");
      }
      current = next;
    }
    scrub.style.setProperty("--progress", (i + .5) / tokens.length);
    scrub.setAttribute("aria-valuenow", position(i));
    const timing = token.stepMs == null ? "" : `, ${fixed(token.stepMs)} milliseconds`;
    scrub.setAttribute("aria-valuetext", `${unit} ${position(i)}, ${piece(token.text)}${timing}`);
    const last = position(tokens.length - 1);
    const suffix = position(0) !== 1 || last !== tokens.length ? ` · ${count(tokens.length)} saved` : " " + unit.toLowerCase() + "s";
    el("position").replaceChildren(field("b", count(position(i))), " / " + count(last), field("span", suffix, "rp-unit"));
    el("back").disabled = i === 0;
    el("forward").disabled = i === tokens.length - 1;
  }

  slider(scrub, () => tokens.length, () => index, seek);
  const resize = new ResizeObserver(center);
  resize.observe(strip);
  signal.addEventListener("abort", () => resize.disconnect(), { once: true });
  document.fonts.ready.then(center);
  return { set, update, center, active, strip };
}
