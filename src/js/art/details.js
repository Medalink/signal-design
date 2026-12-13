import { round1 } from "./traits.js";
export function headpiece(traits, c, size) {
  const { accessory } = traits.style;
  if (!accessory) return "";
  const { w, top, cy, form } = traits.silhouette;
  const cx = form?.portrait?.cx ?? 32;
  const { center = [cx, top], side = [cx + w * .64, top + (cy - top) * .24], band = w, ears } = form?.head ?? {};
  const stroke = size === "small" ? 2.3 : 1.6;
  const solid = (d) => `<path d="${d}" fill="${c.line}"/>`;
  const edge = (d) => `<path d="${d}" fill="none" stroke="${c.face}" stroke-width="1.2"/>`;
  const place = (x, y, angle, art) =>
    `<g transform="translate(${round1(x)} ${round1(y)}) rotate(${angle})" stroke="${c.line}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round" fill="none">${art}</g>`;
  const pin = (art) => place(...side, 24, art);
  switch (accessory) {
    case 1:
      return place(...center, -8, '<path d="M0 0 Q-1-4 2-6"/>' + solid("M0-3 Q-6-2-8-7 Q-2-8 0-3Z M1-5 Q2-10 8-9 Q7-4 1-5Z"));
    case 2:
      return place(center[0], center[1] - 5, -7, '<ellipse rx="10.5" ry="2.8"/>' + edge("M-7.5-1.9 Q-5-2.6-2.4-2.6"));
    case 3:
      return [-1, 1]
        .map((sign, index) =>
          place(
            ...(ears?.[index] ?? [cx + sign * w * 0.62, top + (cy - top) * 0.24]),
            sign * 28,
            solid("M-5 0 Q-2-8 0-9 Q2-8 5 0Z") + edge("M-1.7-2.4 L0-5.8 1.7-2.4"),
          ),
        )
        .join("");
    case 4:
      return pin(
        Array.from({ length: 5 }, (_, i) => `<g transform="rotate(${i * 72})">${solid("M0 0 C-7-8 7-8 0 0Z")}</g>`).join("") +
          `<circle r="2.1" fill="${c.face}" stroke="none"/>`,
      );
    case 5:
      return place(...center, 0, solid("M-7 0 L-9-7 -4-4 0-9 4-4 9-7 7 0 Q0-2-7 0Z") + edge("M-4-2.6 Q0-3.4 4-2.6"));
    case 6:
      return pin(solid("M0 0 Q-9-8-7-1 Q-9 7 0 0 Q9 7 7-1 Q9-8 0 0Z") + edge("M-3.7-1 L0 0 3.7-1") + `<circle r="1.8" fill="${c.face}"/>`);
    case 7: {
      const r = round1(band + 2.8);
      const y = round1(cy - top + 1.4);
      return place(
        cx,
        top,
        0,
        `<path d="M-${r} ${y} V${y - 2} C-${r}-${round1(y * 0.36)} ${r}-${round1(y * 0.36)} ${r} ${y - 2} V${y}"/>` +
          [-1, 1]
            .map(
              (sign) =>
                `<rect x="${round1(sign * (band + 1.2) - 2.8)}" y="${round1(y - 4)}" width="5.6" height="10" rx="2.6" fill="${c.line}"/>` +
                edge(`M${round1(sign * (band + 1.4))} ${round1(y - 1.9)}v4.7`),
            )
            .join(""),
      );
    }
    default:
      return "";
  }
}
export function cheeks(traits, c) {
  const { cheeks } = traits.style;
  if (!cheeks) return "";
  const { w, cy } = traits.silhouette;
  const art =
    cheeks === 1
      ? `<ellipse rx="3" ry="1.7" fill="${c.line}" opacity=".94"/>`
      : cheeks === 2
        ? '<circle cx="-1.9" r=".82"/><circle cx="1.9" r=".82"/><circle cy="1.9" r=".82"/>'
        : '<path d="M0-2.7 1-.9 2.7 0 1 .9 0 2.7-1 .9-2.7 0-1-.9Z"/>';
  return [-1, 1]
    .map(
      (sign) =>
        `<g transform="translate(${round1(32 + sign * w * 0.6)} ${round1(cy + 6.4)}) rotate(${sign * -9})" fill="${c.line}">${art}</g>`,
    )
    .join("");
}
export function sheen(traits, c) {
  const { w, top, cy } = traits.silhouette;
  const point = (angle) => `${round1(32 + (w - 3.6) * Math.cos(angle))} ${round1(cy + (cy - top - 3.6) * Math.sin(angle))}`;
  return `<path d="M${point(3.8)} Q${point(4.04)} ${point(4.34)} M${point(3.55)} L${point(3.58)}" fill="none" stroke="${c.line}" stroke-width="1.7" stroke-linecap="round" opacity=".6"/>`;
}
