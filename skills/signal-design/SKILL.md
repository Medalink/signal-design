---
name: signal-design
description: Build or change UI with the Signal design library (signal-design) - quiet, monochrome CSS components with token-only depth and radius (sd- classes) on Tailwind v4 or plain CSS, attribute-driven JS, optional Chart.js charts. Use when a project depends on signal-design, imports "signal-design" CSS or "signal-design/js", uses sd- classes or data-sd- attributes, or the user asks for Signal-styled pages, app shells, forms, dashboards or charts.
---

# Building UI with Signal

Signal has a strict look: corners only from its radius scale, depth only from its elevation tokens, groups set apart by space, color only for status,
tokens instead of values, two faces (one text face, chosen by the font picker, and one code face), plus a reading serif for long-form prose only. Generic UI habits (pill buttons, a card around every group, hand-written shadows,
colored nav, custom dropdowns) break it. Work from the library's own
parts and check the result.

## 1. Load the contract

Read `AGENTS.md` from the library first. Find it at, in order:
- `node_modules/signal-design/AGENTS.md` (installed in the project), or
- `${CLAUDE_PLUGIN_ROOT}/AGENTS.md` (this plugin's copy).

It covers install (GitHub only, not npm), the seven hard rules, themes, which
part to use for which need (in `docs/building-pages.md`), and the accessibility duties.

## 2. Copy real markup, don't invent it

For each part you need, look it up in `ai/components.json` (same two locations)
and adapt its `html`:

```bash
node -e "const c=require('./node_modules/signal-design/ai/components.json').components; for (const x of c) if (/dialog|shell/i.test(x.title)) console.log(x.title, '|', x.classes.join(' '))"
```

Each entry has `title`, `classes`, `attributes`, `html`, `js` (what `init()`
must wire) and sometimes `script` (a JS snippet). `llms-full.txt` has the same
content as one text file. Token values per theme, with contrast ratios, are in
`ai/tokens.json`; in code always use the variables (`var(--sd-fg-muted)`,
`text-fg-muted`), never the values.

## 3. Wire behavior

If the markup has any `data-sd-*` attribute, call `init()` once from
`signal-design/js`. Charts need `chart.js` and `createChart` from
`signal-design/charts`. State is attributes (`aria-pressed`, `aria-expanded`,
`aria-current`, `data-tone`, `data-open`); set those from app code instead of
adding classes.

## 4. Check before you call it done

Run the checker against the running page(s):

```bash
npx signal-design check http://localhost:5173/ --a11y
```

Fix every failure it reports: corners off the radius scale, shadows off the elevation scale, a font weight
other than 400, 500 and 600 or a family set by name, a color written by hand (use a
`--sd-*` token), a signal color on navigation or headings (keep them grey), more
than one primary button in a view, a text field named only by its placeholder
(add a `<label>`), a `:hover` rule outside `@media (hover: hover)`, horizontal overflow at 1280/768/375px,
a layout shift of 0.1 or more when the fonts arrive (it holds each font back 600ms), fonts not loaded,
console errors, and accessibility violations. If Playwright or axe-core is
missing, install them as dev dependencies
(`pnpm add -D playwright axe-core && npx playwright install chromium`).

Each line starts with its rule (`corners`, `shadows`, `type`, `color`,
`nav-color`, `primary`, `label`, `hover`, `overflow`, `shift`, `fonts`, `console`, `a11y`). Put
`data-sd-check-ignore="color"` on an element that is right on purpose (a palette
swatch), or pass `--skip color` to turn a rule off for the run. Never use either
to hide a real violation.

## Quick don'ts

- No `rounded-[...]` or `rounded-full`, no `shadow-*` (blurred), hex colors or new fonts.
- No color on navigation, headings or decorative icons.
- No custom modal, tooltip, tabs, dropdown or sidebar layout: use `<dialog class="sd-dialog">`,
  `data-sd-tip`, `role="tab"`, `<select>`/`sd-combobox`, and `sd-shell`.
- Icon-only buttons need `aria-label`; each page needs one `<h1>` and a `.sd-skip` link.
