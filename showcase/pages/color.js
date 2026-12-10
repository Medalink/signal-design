import { mountLibrary } from "../library.js";

mountLibrary();

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/* ---- Contrast ------------------------------------------------------------ */

function rgb(value) {
  const probe = document.createElement("span");
  probe.style.color = value;
  document.body.append(probe);
  const [r, g, b, a = 1] = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
  probe.remove();
  return { r, g, b, a };
}
function luminance({ r, g, b }) {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(fg, bg) {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

function renderContrast() {
  const bg = rgb(css("--sd-canvas"));
  const rows = ["fg", "fg-muted", "fg-subtle", "fg-faint", "accent", "success", "danger", "warning", "pending", "extra"].map((role) => {
    const r = ratio(rgb(css(`--sd-${role}`)), bg);
    const grade = r >= 7 ? ["AAA", "success"] : r >= 4.5 ? ["AA", "success"] : r >= 3 ? ["large only", "pending"] : ["fail", "danger"];
    return `<tr><td><span class="inline-block size-3 align-middle mr-2" style="background:var(--sd-${role})"></span>${role}</td><td class="sd-num">${r.toFixed(2)}</td><td><span class="sd-badge" data-tone="${grade[1]}">${grade[0]}</span></td></tr>`;
  });
  document.querySelector("[data-contrast]").innerHTML = `<thead><tr><th>Role</th><th class="sd-num">Ratio</th><th>Small text</th></tr></thead><tbody>${rows.join("")}</tbody>`;
}

function renderValues() {
  for (const el of document.querySelectorAll(".swatch [data-value]")) el.textContent = css(el.dataset.value);
}

/* ---- Theme-dependent bits ------------------------------------------------ */

function refresh() {
  renderValues();
  renderContrast();
}
document.addEventListener("sd:theme", () => requestAnimationFrame(refresh));
matchMedia("(prefers-color-scheme: light)").addEventListener("change", refresh);
refresh();
