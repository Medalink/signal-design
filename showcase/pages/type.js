import { mountLibrary } from "../library.js";

mountLibrary();

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/* ---- Type scale ---------------------------------------------------------- */

const SCALE = [
  ["2xs", "labels, status lines"],
  ["xs", "nav, wordmark, kbd"],
  ["sm", "meta, hints"],
  ["base", "body"],
  ["md", "dense lead"],
  ["lg", "row outcome, lead"],
  ["xl", "page title"],
  ["2xl", "display on phones"],
  ["3xl", "display"],
  ["4xl", "landing"],
  ["5xl", "hero"],
];
document.querySelector("[data-type-scale]").innerHTML =
  `<thead><tr><th>Token</th><th class="sd-num">Size</th><th>Use</th><th>Sample</th></tr></thead><tbody>` +
  SCALE.map(([t, use]) => {
    const px = parseFloat(css(`--text-${t}`)) * 16;
    return `<tr><td><code>text-${t}</code></td><td class="sd-num">${px}px</td><td class="text-fg-subtle">${use}</td><td class="whitespace-nowrap" style="font-size:var(--text-${t});line-height:1.2">Signal</td></tr>`;
  }).join("") +
  `</tbody>`;

const playground = document.getElementById("tokens-playground");
const playInput = document.getElementById("type-play-text");
const play = { face: "system", weight: "normal", size: "base", tracking: "normal", numerals: "proportional" };

function paintPlayground() {
  const text = playInput.value || playInput.defaultValue;
  for (const el of playground.querySelectorAll("[data-play-text]")) {
    el.textContent = text;
    el.style.fontSize = `var(--text-${play.size})`;
    el.style.lineHeight = `var(--text-${play.size}--line-height)`;
    el.style.fontWeight = `var(--font-weight-${play.weight})`;
    el.style.letterSpacing = `var(--tracking-${play.tracking})`;
    el.style.fontVariantNumeric = play.numerals === "tabular" ? "tabular-nums" : "proportional-nums";
  }
  for (const el of playground.querySelectorAll("[data-play-glyphs]")) {
    el.style.fontWeight = `var(--font-weight-${play.weight})`;
    el.style.fontVariantNumeric = play.numerals === "tabular" ? "tabular-nums" : "proportional-nums";
  }
  for (const el of playground.querySelectorAll("[data-play-face]")) {
    if (play.face === "reading") {
      el.removeAttribute("data-font");
      el.style.fontFamily = "var(--sd-font-reading)";
    } else {
      el.dataset.font = play.face;
      el.style.fontFamily = "";
    }
  }
}

playground.addEventListener("change", (event) => {
  const control = event.target.closest("[data-play]");
  if (!control) return;
  play[control.dataset.play] = event.detail.value;
  paintPlayground();
});
playInput.addEventListener("input", paintPlayground);
paintPlayground();
