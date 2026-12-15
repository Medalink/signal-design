/**
 * Signal's hard rules as page checks, shared by the `signal-design check` CLI
 * and the repo's own scripts/check.mjs. Each function runs inside the page
 * (pass it to page.evaluate), so it must not use anything from this module.
 * A finding is a string that starts with its rule, "<rule>: <where>: <what>".
 * An element carries data-sd-check-ignore="<rule> …" to exempt its subtree.
 */

/** Every rule the gate checks, by the name a finding, --skip and data-sd-check-ignore use. */
export const RULES = ["corners", "shadows", "type", "color", "nav-color", "primary", "label", "hover", "overflow", "shift", "fonts", "console", "a11y", "target", "transition", "zoom", "scheme", "statusbar"];

/** The smallest hit area, in px, the target rule accepts on a fine pointer and on a coarse one (WCAG 2.5.8 and the phone pass). */
export const TARGET_MIN = 24;
export const TARGET_MIN_COARSE = 44;

/**
 * Corners off the radius scale (corners) and blurred shadows (shadows) anywhere on the page.
 * A corner passes when it is 0, the resolved value of --sd-radius-mark, -control
 * or -round, a percentage of 50 or more, or at least half the element's shorter
 * side (a circle or a stadium).
 * The blurred parts Signal itself draws (the elevation steps, edge shadows and the sd-glow halo) are read
 * off the tokens, per theme holder, since a subtree with data-theme resolves
 * them to its own colors, and allowed. A shadow in transition is judged by
 * the value it is heading to, not the mix it shows on the way.
 */
export function sweep(elements) {
  const bad = [];
  const ignored = (el, rule) => !!el.closest(`[data-sd-check-ignore~="${rule}"]`);
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.className && typeof el.className === "string" ? `.${el.className.trim().split(/\s+/).join(".")}` : "");
  const landing = (el) => el.getAnimations().find((a) => a.transitionProperty === "box-shadow" && a.playState === "running")?.effect.getKeyframes().at(-1)?.boxShadow;
  const scale = (() => {
    const probe = document.createElement("i");
    probe.style.display = "none";
    document.documentElement.append(probe);
    const values = new Set();
    for (const token of ["mark", "control", "round"]) {
      probe.style.borderRadius = `var(--sd-radius-${token})`;
      values.add(getComputedStyle(probe).borderTopLeftRadius);
    }
    probe.remove();
    return values;
  })();
  const offScale = (value, el, s) => {
    const rect = el.getBoundingClientRect();
    const shorter = Math.min(parseFloat(s.width) || rect.width, parseFloat(s.height) || rect.height);
    const parts = value.split(" ");
    const full = (part) => (part.endsWith("%") ? parseFloat(part) >= 50 : parseFloat(part) >= shorter / 2);
    if (parts.every(full)) return false;
    if (new Set(parts).size > 1) return true;
    return !(parseFloat(parts[0]) === 0 || scale.has(parts[0]));
  };
  const allowed = new Map();
  for (const holder of [...new Set([document.documentElement, ...document.querySelectorAll("[data-theme]")])]) {
    const probe = document.createElement("i");
    probe.style.display = "none";
    probe.style.boxShadow = "var(--sd-shadow-1), var(--sd-shadow-2), var(--sd-shadow-3), var(--sd-shadow-4), var(--sd-shadow-control), var(--sd-edge-below), var(--sd-edge-above), var(--sd-edge-left), var(--sd-edge-right)";
    holder.append(probe);
    const shadow = getComputedStyle(probe).boxShadow;
    probe.remove();
    allowed.set(holder, new Set(shadow === "none" ? [] : shadow.split(/,(?![^(]*\))/).map((p) => p.trim())));
  }
  for (const bar of document.querySelectorAll(".sd-statusbar, .sd-shell-status, .sd-statusbar-fixed")) {
    if (ignored(bar, "statusbar")) continue;
    const cells = bar.querySelectorAll(":scope > :not(script, style, template)");
    if (bar.matches(".sd-statusbar[data-cells]") && cells.length && [...cells].every((cell) => cell.matches(".sd-statusbar-cell"))) continue;
    const message = `statusbar: ${describe(bar)}: use sd-statusbar with data-cells and direct sd-statusbar-cell children (see Navigation, Bottom status bar)`;
    bad.push(message);
    elements?.push([message, bar]);
  }
  for (const el of document.querySelectorAll("body *")) {
    const skipCorners = ignored(el, "corners");
    const skipShadows = ignored(el, "shadows");
    for (const pseudo of [null, "::before", "::after"]) {
      const s = getComputedStyle(el, pseudo);
      if (pseudo && (s.content === "none" || s.content === "normal")) continue;
      const where = describe(el) + (pseudo || "");
      const radii = skipCorners ? [] : [...new Set(["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"].map((corner) => s[corner]))];
      for (const value of radii) {
        if (value && offScale(value, el, s)) {
          const message = `corners: ${where}: radius ${value} is not on the radius scale (use --sd-radius-mark, -control or -round)`;
          bad.push(message);
          elements?.push([message, el]);
        }
      }
      const shadow = skipShadows || s.boxShadow === "none" || el.matches(".sd-glow") ? "none" : ((!pseudo && landing(el)) || s.boxShadow);
      if (shadow !== "none") {
        const ok = allowed.get(el.closest("[data-theme]") ?? document.documentElement);
        for (const part of shadow.split(/,(?![^(]*\))/)) {
          const nums = part.replace(/rgba?\([^)]*\)|#[0-9a-f]+/gi, "").match(/-?[\d.]+px/g) || [];
          const [, , blur = "0px"] = nums;
          if (parseFloat(blur) > 0 && !ok.has(part.trim())) {
            const message = `shadows: ${where}: blurred shadow ${part.trim()} (use an elevation step: --sd-shadow-1 to -4)`;
            bad.push(message);
            elements?.push([message, el]);
          }
        }
      }
    }
  }
  return bad;
}

/**
 * Text uses the weights, families and sizes Signal sets (type). The weights are 400,
 * 500 and 600, in any face. The family is whichever of
 * --sd-font-sans, --sd-font-mono and --sd-font-reading is set on the element,
 * which a data-font on a subtree can change, so each is read there.
 * No text is under 12px, and navigation, buttons, fields and their labels are at
 * least 14px. A key hint, badge or count inside one of those is a mark, so it
 * keeps the 12px floor.
 */
export function typeRule(floor = { text: 12, control: 14 }, elements) {
  const found = new Set();
  const add = (el, message) => {
    found.add(message);
    elements?.push([message, el]);
  };
  const control = "nav a, .sd-sidebar-link, .sd-rail-item, [role=tab], .sd-breadcrumb a, [role=menuitem], .sd-btn, .sd-field-label";
  const mark = 'kbd, .sd-kbd, [class*="sd-badge"], .sd-count, .sd-avatar';
  const ignored = (el, rule) => !!el.closest(`[data-sd-check-ignore~="${rule}"]`);
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");
  const norm = (family) => family.replace(/["']/g, "").replace(/\s+/g, "").toLowerCase();
  const field = "input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=hidden]), textarea, select, button";
  for (const el of document.querySelectorAll("body *")) {
    if (!el.getClientRects().length || el.closest("svg, canvas")) continue;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden") continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !el.matches(field)) continue;
    if (ignored(el, "type")) continue;
    const family = norm(s.fontFamily);
    const face = ["sans", "mono", "reading"].find((name) => norm(s.getPropertyValue(`--sd-font-${name}`)) === family);
    if (!face) add(el, `type: ${describe(el)}: font-family "${s.fontFamily.split(",")[0].replace(/["']/g, "").trim()}" (set it with font-sans or font-mono)`);
    const weight = parseInt(s.fontWeight, 10);
    if (weight !== 400 && weight !== 500 && weight !== 600) add(el, `type: ${describe(el)}: font-weight ${s.fontWeight} (Signal uses 400, 500 and 600)`);
    const size = parseFloat(s.fontSize);
    if (!size || el.closest('[role="img"]')) continue;
    if (size < floor.text) add(el, `type: ${describe(el)}: font-size ${s.fontSize} (no text under ${floor.text}px)`);
    else if (size < floor.control && (el.matches(field) || el.closest(control)) && !el.closest(mark))
      add(el, `type: ${describe(el)}: font-size ${s.fontSize} (navigation, buttons, fields and labels are at least ${floor.control}px)`);
  }
  return [...found];
}

/**
 * No hard-coded colors (color). A color that comes from a token changes with
 * the theme, so the page is read in ink and in paper, and a color that is the
 * same in both, and is not the value of any --sd-* token in ink, in paper or
 * in the theme the page is in, was written by hand. A hex copied from a token
 * passes: the rule cannot tell it from the token.
 * Tints of a token pass (alpha is ignored), and so does a person's own color
 * (--who, --edge). Every element that carries data-theme flips with <html>, so
 * an app themed on its body or root is read too. The themes are put back when
 * the function returns. Transitions are off while it reads, and the restored
 * styles are computed before they come back, so the flip starts none;
 * animations are left running, since stopping them restarts them.
 */
export function colorRule() {
  const found = new Map();
  const html = document.documentElement;
  const ignored = (el, rule) => !!el.closest(`[data-sd-check-ignore~="${rule}"]`);
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");

  // "r,g,b" of any CSS color, alpha dropped, by painting it on a canvas (that reads hex, oklch() and color-mix() alike).
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const paint = (value) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#010203";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data;
  };
  const unset = ([r, g, b, a]) => r === 1 && g === 2 && b === 3 && a === 255;
  const memo = new Map();
  const rgb = (value) => {
    value = value.trim();
    if (!value) return "";
    if (!memo.has(value)) {
      const plain = paint(value);
      let key = "";
      if (plain[3] !== 0 && !unset(plain)) {
        // Painting the color with its alpha set to 1 keeps the channels exact; a translucent paint rounds them.
        const opaque = paint(`rgb(from ${value} r g b / 1)`);
        const [r, g, b] = unset(opaque) ? plain : opaque;
        key = `${r},${g},${b}`;
      }
      memo.set(value, key);
    }
    return memo.get(value);
  };

  // Every element that sets a theme, <html> first: an app may set it on its
  // body or its root instead, and a part of the page may set its own.
  const holders = [...new Set([html, ...document.querySelectorAll("[data-theme]")])];
  // The tokens are the --sd-* custom properties a theme holder has. Its
  // computed style lists them whatever origin the stylesheet came from.
  const tokens = new Set();
  const collect = () => {
    for (const holder of holders) {
      const s = getComputedStyle(holder);
      for (const name of s) if (name.startsWith("--sd-")) tokens.add(rgb(s.getPropertyValue(name)));
    }
    tokens.delete("");
  };
  // A token's value in the theme the page is in counts, and in ink and paper:
  // a script that painted a token's color inline (the ornament glints)
  // repaints on sd:theme, which this flip does not send. Graphite's values
  // count only on a page in graphite, or #1a1a1a written by hand would pass.
  collect();
  if (!tokens.size) return [];

  const properties = [
    ["color", "color", null],
    ["background-color", "backgroundColor", null],
    ["border-top-color", "borderTopColor", "borderTopWidth"],
    ["border-right-color", "borderRightColor", "borderRightWidth"],
    ["border-bottom-color", "borderBottomColor", "borderBottomWidth"],
    ["border-left-color", "borderLeftColor", "borderLeftWidth"],
    ["outline-color", "outlineColor", "outlineWidth"],
  ];
  const shown = [html, ...document.querySelectorAll("body, body *")].filter(
    (el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden" && !ignored(el, "color"),
  );
  const index = new Map(shown.map((el, i) => [el, i]));
  const read = () =>
    shown.map((el) => {
      const s = getComputedStyle(el);
      return properties.map(([, key, width]) => (width && !(parseFloat(s[width]) > 0 && (key !== "outlineColor" || s.outlineStyle !== "none")) ? "" : s[key]));
    });

  const was = holders.map((el) => el.getAttribute("data-theme"));
  const quiet = document.createElement("style");
  // Content-visibility off while reading: a skipped subtree (a wall tile below
  // the fold) can serve its cached style through the theme flip and read as
  // the same color in every theme. Nothing here renders; forcing the subtree
  // in only makes the reads current.
  quiet.textContent = "*,*::before,*::after{transition:none!important;content-visibility:visible!important}";
  document.head.append(quiet);
  let ink, paper, user;
  try {
    for (const theme of ["ink", "paper"]) {
      for (const holder of holders) holder.setAttribute("data-theme", theme);
      collect();
      if (theme === "ink") {
        ink = read();
        user = shown.map((el) => {
          const s = getComputedStyle(el);
          return [rgb(s.getPropertyValue("--who")), rgb(s.getPropertyValue("--edge"))];
        });
      } else paper = read();
    }
  } finally {
    holders.forEach((holder, i) => (was[i] == null ? holder.removeAttribute("data-theme") : holder.setAttribute("data-theme", was[i])));
    // Compute the restored styles while transitions are still off, so none starts when the style goes.
    read();
    quiet.remove();
  }

  shown.forEach((el, i) =>
    properties.forEach(([name], j) => {
      const value = ink[i][j];
      if (!value || value !== paper[i][j]) return;
      const key = rgb(value);
      if (!key || tokens.has(key) || user[i].includes(key)) return;
      // Text color is inherited: report the element that set it, not everything under it.
      const parent = index.get(el.parentElement);
      if (name === "color" && parent !== undefined && ink[parent][j] === value && paper[parent][j] === value) return;
      const label = `${describe(el)} ${name}`;
      if (!found.has(label)) found.set(label, `color: ${describe(el)}: ${name} ${value} is the same in every theme (use a --sd-* token)`);
    }),
  );
  return [...found.values()];
}

/**
 * Navigation and headings stay grey (nav-color). Their text color is never a
 * signal role: accent, success, danger, warning, pending or extra, read on the
 * element so a themed subtree counts. Status is allowed to be colored, so
 * anything in a data-tone, a badge, a count, a dot or a status is left alone,
 * and so is a person's own color (--who).
 */
export function navColorRule() {
  const found = new Map();
  const ignored = (el, rule) => !!el.closest(`[data-sd-check-ignore~="${rule}"]`);
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");
  // "r,g,b" of any CSS color, alpha dropped, by painting it on a canvas.
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const paint = (value) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#010203";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data;
  };
  const unset = ([r, g, b, a]) => r === 1 && g === 2 && b === 3 && a === 255;
  const memo = new Map();
  const rgb = (value) => {
    value = value.trim();
    if (!value) return "";
    if (!memo.has(value)) {
      const plain = paint(value);
      let key = "";
      if (plain[3] !== 0 && !unset(plain)) {
        const opaque = paint(`rgb(from ${value} r g b / 1)`);
        const [r, g, b] = unset(opaque) ? plain : opaque;
        key = `${r},${g},${b}`;
      }
      memo.set(value, key);
    }
    return memo.get(value);
  };
  const roles = ["accent", "success", "danger", "warning", "pending", "extra"];
  const nav = ["h1", "h2", "h3", "h4", "h5", "h6", "nav a", ".sd-sidebar-link", ".sd-rail-item", "[role=tab]", ".sd-breadcrumb a"];
  for (const el of document.querySelectorAll([...nav, ...nav.map((selector) => `${selector} svg`)].join(", "))) {
    if (!el.getClientRects().length || el.closest('[data-tone], [class*="sd-badge"], .sd-count, .sd-dot, .sd-status') || ignored(el, "nav-color")) continue;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden") continue;
    const color = rgb(s.color);
    if (!color || color === rgb(s.getPropertyValue("--who"))) continue;
    const role = roles.find((name) => rgb(s.getPropertyValue(`--sd-${name}`)) === color);
    if (role) found.set(`${describe(el)} ${role}`, `nav-color: ${describe(el)}: color ${s.color} is the ${role} role (navigation and headings stay grey)`);
  }
  return [...found.values()];
}

/**
 * One primary button per view (primary). A view is the page, or the open
 * dialog or popover a button is in, so a confirm dialog may have its own.
 * A finding names the view and its buttons.
 */
export function primaryRule(elements) {
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");
  const views = new Map();
  for (const el of document.querySelectorAll(".sd-btn-primary")) {
    if (!el.getClientRects().length || getComputedStyle(el).visibility === "hidden" || el.closest('[data-sd-check-ignore~="primary"]')) continue;
    let view = null;
    try {
      view = el.closest("dialog[open], [popover]:popover-open");
    } catch {
      view = el.closest("dialog[open]");
    }
    if (!views.has(view)) views.set(view, []);
    views.get(view).push(el);
  }
  const text = (el) => (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
  return [...views]
    .filter(([, buttons]) => buttons.length > 1)
    .map(([view, buttons]) => {
      const message = `primary: ${view ? describe(view) : "the page"} has ${buttons.length} primary buttons (one per view): ${buttons.map((b) => `${describe(b)} "${text(b)}"`).join(", ")}`;
      elements?.push([message, buttons]);
      return message;
    });
}

/**
 * A placeholder is not a label (label). A text field with a placeholder needs
 * a name that stays once the user types: a <label>, aria-label,
 * aria-labelledby or title. axe takes the placeholder as a name; WCAG 3.3.2
 * does not, because it disappears.
 */
export function labelRule(elements) {
  const found = [];
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");
  const named = (el, attribute) => !!el.getAttribute(attribute)?.trim();
  const fields = "input:not([type=checkbox],[type=radio],[type=hidden],[type=button],[type=submit],[type=reset],[type=image],[type=range],[type=color],[type=file]), textarea";
  for (const el of document.querySelectorAll(fields)) {
    if (!el.placeholder?.trim() || !el.getClientRects().length || getComputedStyle(el).visibility === "hidden") continue;
    if (el.labels?.length || named(el, "aria-label") || named(el, "aria-labelledby") || named(el, "title") || el.closest('[data-sd-check-ignore~="label"]')) continue;
    const message = `label: ${describe(el)}: the placeholder "${el.placeholder.trim().slice(0, 30)}" is the only name (add a label, aria-label or aria-labelledby; a placeholder disappears when you type)`;
    found.push(message);
    elements?.push([message, el]);
  }
  return found;
}

/**
 * A :hover rule must sit in @media (hover: hover) (hover). On a touch screen
 * the last element tapped keeps :hover until something else is tapped, so an
 * unguarded hover fill stays on. This reads the style sheets, not the page, so
 * it runs once per URL. :hover inside :not() is allowed: it excludes the
 * hovered state rather than styling it. A sheet from another origin cannot be
 * read and is skipped.
 */
export function hoverRule() {
  const found = new Set();
  const guard = /(?<!not\s*)\((any-)?hover(\s*:\s*hover)?\)|\bnot\s*\((any-)?hover\s*:\s*none\)/;
  const withoutNot = (selector) => {
    let out = "";
    for (let i = 0; i < selector.length; i++) {
      if (selector.startsWith(":not(", i)) {
        let depth = 0;
        let j = i + 4;
        for (; j < selector.length; j++) {
          if (selector[j] === "(") depth++;
          if (selector[j] === ")" && --depth === 0) break;
        }
        i = j;
      } else out += selector[i];
    }
    return out;
  };
  const walk = (rules, where, guarded) => {
    for (const rule of rules) {
      if (rule.type === CSSRule.STYLE_RULE) {
        if (!guarded && withoutNot(rule.selectorText).includes(":hover")) {
          found.add(`hover: ${rule.selectorText.replace(/\s+/g, " ").slice(0, 100)} in ${where} stays on after a tap on touch screens; put it in @media (hover: hover)`);
        }
        if (rule.cssRules?.length) walk(rule.cssRules, where, guarded);
      } else if (rule.cssRules) {
        walk(rule.cssRules, where, guarded || (rule.type === CSSRule.MEDIA_RULE && guard.test(rule.conditionText)));
      }
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    walk(rules, sheet.href ?? "inline style", false);
  }
  return [...found];
}

/**
 * A control needs a hit area of at least `min` by `min` px (target): 24 by
 * default (WCAG 2.5.8), 44 on the phone pass. The hit area is what answers
 * elementFromPoint along the control's own centre lines, so a pseudo-element
 * that extends the control counts and a bigger drawing is not needed; a
 * checkbox counts its label. Pass the minimum as the argument of page.evaluate.
 * Anything inline in a sentence (a link, a mark, a spoiler) is exempt, as
 * WCAG 2.5.8 allows, since the line of text sets its size; so are disabled controls and ones that something covers at their centre.
 * A control cut by the viewport edge or a sticky bar is measured again at the
 * centre of the viewport.
 */
export function targetRule(min = 24, elements) {
  const found = [];
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");
  const selector =
    'a[href], button, input:not([type=hidden]), select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"]';
  const CAP = 60;
  const saved = new Map();
  const [x0, y0] = [scrollX, scrollY];
  for (const el of document.querySelectorAll(selector)) {
    if (!el.getClientRects().length || el.matches(":disabled") || el.getAttribute("aria-disabled") === "true" || el.closest('[data-sd-check-ignore~="target"], [inert]')) continue;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.pointerEvents === "none") continue;
    if (s.display === "inline" && [...el.parentNode.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const own = (hit) => !!hit && (hit === el || el.contains(hit) || [...(el.labels ?? [])].some((l) => l.contains(hit)));
    const inView = (r) => r.left + r.width / 2 >= 0 && r.top + r.height / 2 >= 0 && r.left + r.width / 2 < innerWidth && r.top + r.height / 2 < innerHeight;
    const centre = () => {
      for (let p = el.parentElement; p; p = p.parentElement) if (!saved.has(p) && (p.scrollTop || p.scrollLeft || p.scrollHeight > p.clientHeight || p.scrollWidth > p.clientWidth)) saved.set(p, [p.scrollLeft, p.scrollTop]);
      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    };
    const measure = () => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (!inView(r) || !own(document.elementFromPoint(cx, cy))) return null;
      if (r.width >= min && r.height >= min) return [min, min];
      const reach = (dx, dy) => {
        let n = 0;
        while (n < CAP) {
          const x = cx + dx * (n + 1);
          const y = cy + dy * (n + 1);
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || !own(document.elementFromPoint(x, y))) break;
          n++;
        }
        return n;
      };
      return [reach(-1, 0) + reach(1, 0) + 1, reach(0, -1) + reach(0, 1) + 1];
    };
    const short = (size) => !!size && (size[0] < min || size[1] < min);
    let centred = !inView(el.getBoundingClientRect());
    if (centred) centre();
    let size = measure();
    if (short(size) && !centred) {
      centre();
      size = measure();
    }
    if (short(size)) {
      const message = `target: ${describe(el)}: hit area ${size[0]} by ${size[1]}px (needs ${min} by ${min}; grow it with a pseudo-element, not a bigger drawing)`;
      found.push(message);
      elements?.push([message, el]);
    }
  }
  for (const [p, [left, top]] of saved) p.scrollTo({ left, top, behavior: "instant" });
  scrollTo({ left: x0, top: y0, behavior: "instant" });
  return found;
}

/**
 * Never `transition: all` (transition). A style rule that sets
 * transition-property to all, by the longhand or by a shorthand that leaves
 * the property out, animates every property, layout ones included. Like the
 * hover rule it reads the style sheets, so it runs once per URL, and skips a
 * sheet from another origin.
 */
export function transitionRule() {
  const found = new Set();
  const topLevel = (text, separator) => {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "(") depth++;
      else if (text[i] === ")") depth--;
      else if (depth === 0 && separator.test(text[i])) {
        if (i > start) parts.push(text.slice(start, i));
        start = i + 1;
      }
    }
    if (start < text.length) parts.push(text.slice(start));
    return parts.map((part) => part.trim()).filter(Boolean);
  };
  const keywords = /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|normal|allow-discrete|none|initial|inherit|unset|revert|revert-layer)$/;
  const implicitAll = (shorthand) =>
    !!shorthand &&
    topLevel(shorthand, /,/).some((item) => {
      const words = topLevel(item, /\s/);
      if (words.length === 1 && words[0] === "none") return false;
      const named = words.find((word) => /^-?[a-z_-][\w-]*$/i.test(word) && !keywords.test(word.toLowerCase()));
      return !named || named === "all";
    });
  const walk = (rules, where) => {
    for (const rule of rules) {
      if (rule.type === CSSRule.STYLE_RULE) {
        const property = rule.style.getPropertyValue("transition-property").trim();
        const shorthand = rule.style.getPropertyValue("transition").trim();
        if ((property && property.split(",").some((part) => part.trim() === "all")) || (!property && implicitAll(shorthand))) {
          found.add(`transition: ${rule.selectorText.replace(/\s+/g, " ").slice(0, 100)} in ${where} transitions every property (list the properties: transition: background-color var(--sd-motion-fast) ...)`);
        }
        if (rule.cssRules?.length) walk(rule.cssRules, where);
      } else if (rule.cssRules) walk(rule.cssRules, where);
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    walk(rules, sheet.href ?? "inline style");
  }
  return [...found];
}

/**
 * A page must not disable zoom (zoom): a viewport meta with user-scalable=no
 * (or 0) or a maximum-scale under 2 stops people with low vision enlarging it
 * (WCAG 1.4.4).
 */
export function zoomRule() {
  const found = [];
  for (const meta of document.querySelectorAll('meta[name="viewport" i]')) {
    if (meta.closest('[data-sd-check-ignore~="zoom"]')) continue;
    const content = (meta.getAttribute("content") ?? "").toLowerCase();
    const props = Object.fromEntries(content.split(/[,;]/).map((part) => part.split("=").map((x) => x.trim())).filter(([name]) => name));
    const scale = parseFloat(props["maximum-scale"]);
    if (props["user-scalable"] === "no" || props["user-scalable"] === "0") found.push(`zoom: meta viewport "${content}" sets user-scalable=${props["user-scalable"]} (let people zoom)`);
    else if (scale < 2) found.push(`zoom: meta viewport "${content}" sets maximum-scale=${props["maximum-scale"]} (allow at least 2, or leave it out)`);
  }
  return found;
}

/**
 * color-scheme must match the theme (scheme). The browser draws native
 * scrollbars, form controls and the select picker from the root's computed
 * color-scheme, so a dark page needs dark and a light page must not be dark
 * only. "light dark" follows the OS and is accepted. Every element with
 * data-theme and an opaque background is read too.
 */
export function schemeRule() {
  const found = [];
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const describe = (el) =>
    el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.getAttribute("class")?.trim() ? `.${el.getAttribute("class").trim().split(/\s+/).slice(0, 3).join(".")}` : "");
  const luma = (value) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#010203";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return a < 255 || (r === 1 && g === 2 && b === 3) ? null : (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  const html = document.documentElement;
  for (const el of new Set([html, ...document.querySelectorAll("[data-theme]")])) {
    if (el.closest('[data-sd-check-ignore~="scheme"]')) continue;
    let l = luma(getComputedStyle(el).backgroundColor);
    if (l === null && el === html) l = luma(getComputedStyle(document.body).backgroundColor) ?? 1;
    if (l === null) continue;
    const words = getComputedStyle(el).colorScheme.split(/\s+/).filter((w) => w && w !== "only" && w !== "normal");
    const dark = words.includes("dark");
    const light = words.includes("light");
    if (dark && light) continue;
    const shown = getComputedStyle(el).colorScheme;
    if (l < 0.5 && !dark) found.push(`scheme: ${describe(el)}: color-scheme is "${shown}" on a dark background (set color-scheme: dark; native scrollbars and form controls would draw light)`);
    if (l >= 0.5 && dark) found.push(`scheme: ${describe(el)}: color-scheme is "${shown}" on a light background (set color-scheme: light)`);
  }
  return found;
}

/** Source Code Pro faces after loading:["400:loaded", "600:loaded", …]. The local() fallback faces are left out; they have nothing to load. */
export async function fontFaces() {
  const web = [...document.fonts].filter((f) => !f.family.includes(" Fallback"));
  await Promise.all(web.map((f) => f.load().catch(() => {})));
  return web.filter((f) => f.family.includes("Source Code Pro")).map((f) => `${f.weight}:${f.status}`);
}

/** Horizontal overflow in px and the first elements sticking out. */
export function overflow(nodes) {
  const px = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (px <= 0) return { px: 0, culprits: [] };
  const sticking = [...document.querySelectorAll("body *")]
    .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
    .slice(0, 5);
  nodes?.push(...sticking);
  return { px, culprits: sticking.map((el) => el.outerHTML.slice(0, 90)) };
}

/** A page whose layout shift reaches this value, while its fonts arrive late, fails the shift rule. */
export const SHIFT_LIMIT = 0.1;

/**
 * Launch options for the Chromium that checks a page. Headless Chromium hints
 * glyphs fully, which snaps each advance of a hinted system font (Arial,
 * Liberation Sans) to the pixel grid, so a fallback face sized to the web font
 * still sets 4 to 8% wider or narrower depending on the font size. Chrome on a
 * desktop keeps the font's own advances (no hinting on macOS, slight on
 * Linux), and so does this, so the shift rule measures what people see.
 */
export const CHROMIUM_LAUNCH = { args: ["--font-render-hinting=none"] };

/** How long holdFonts keeps each font response back. */
export const SHIFT_HOLD_MS = 600;

/**
 * Holds every font response (woff, woff2, ttf, otf) back by `ms`, so a page
 * that moves when its fonts arrive moves while the check is watching. Call it
 * before page.goto. It returns a function that lets fonts through again.
 */
export async function holdFonts(page, ms = SHIFT_HOLD_MS) {
  const fonts = /\.(?:woff2?|ttf|otf)(?:[?#]|$)/i;
  const hold = async (route) => {
    await new Promise((done) => setTimeout(done, ms));
    await route.continue().catch(() => {});
  };
  await page.route(fonts, hold);
  return () => page.unroute(fonts, hold).catch(() => {});
}

/**
 * Starts recording layout shifts (shift). Pass it to page.addInitScript before
 * page.goto; it runs in the page, so it must not use anything from this
 * module. Shifts the person caused (hadRecentInput) are left out, and so are
 * shifts of elements in a data-sd-check-ignore="shift" subtree. Read them with
 * window.__sdShifts() once the page has settled.
 */
export function watchShifts() {
  const found = [];
  const describe = (el) => {
    const classes = (el.getAttribute?.("class") ?? "").split(/\s+/).filter((name) => name.startsWith("sd-")).slice(0, 2);
    return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (classes.length ? `.${classes.join(".")}` : "");
  };
  const take = (entries) => {
    for (const entry of entries) {
      if (entry.hadRecentInput) continue;
      const sources = entry.sources
        .filter((source) => source.node?.nodeType === 1 && !source.node.closest('[data-sd-check-ignore~="shift"]'))
        .map((source) => {
          const from = source.previousRect;
          const to = source.currentRect;
          const moved = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), Math.abs(to.width - from.width), Math.abs(to.height - from.height));
          return { name: describe(source.node), weight: moved * Math.max(from.width * from.height, to.width * to.height) };
        });
      if (entry.sources.length && !sources.length) continue;
      found.push({ time: entry.startTime, value: entry.value, sources });
    }
  };
  const observer = new PerformanceObserver((list) => take(list.getEntries()));
  observer.observe({ type: "layout-shift", buffered: true });
  window.__sdShifts = () => {
    take(observer.takeRecords());
    return found;
  };
}

/**
 * The shift rule, from what watchShifts recorded: the page's layout shift as
 * Chrome reports it (the worst session window: shifts less than a second
 * apart, in a window of at most five seconds). At SHIFT_LIMIT or more it is a
 * finding that names the elements that moved most.
 */
export function shiftFindings(entries) {
  let session = { value: 0, entries: [] };
  let worst = session;
  let start = -Infinity;
  let last = -Infinity;
  for (const entry of entries.slice().sort((a, b) => a.time - b.time)) {
    if (!session.entries.length || entry.time - last >= 1000 || entry.time - start >= 5000) {
      session = { value: 0, entries: [] };
      start = entry.time;
    }
    session.value += entry.value;
    session.entries.push(entry);
    last = entry.time;
    if (session.value > worst.value) worst = session;
  }
  if (worst.value < SHIFT_LIMIT) return [];
  const weight = new Map();
  for (const entry of worst.entries) for (const source of entry.sources) weight.set(source.name, (weight.get(source.name) ?? 0) + source.weight);
  const moved = [...weight].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
  return [`shift: layout shift ${worst.value.toFixed(3)} while the fonts load (limit ${SHIFT_LIMIT}), moved: ${moved.join(", ") || "no element named"} (give the fallback font the web font's metrics)`];
}
