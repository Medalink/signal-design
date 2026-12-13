export function mirror(left) {
  return [...left, ...left.slice(0, -1).reverse().map(([x, y, dx, dy]) => dx == null ? [64 - x, y] : [64 - x, y, dx, -dy])];
}

export const both = (markup) => markup + `<g transform="translate(64 0) scale(-1 1)">${markup}</g>`;
export const stroke = (d, opacity = 1) => `<path d="${d}" opacity="${opacity}"/>`;
export const wash = (d) => `<path d="${d}" fill="currentColor" fill-opacity=".2"/>`;
export const solid = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
export const light = (x, y, r = 1.5) => `<circle class="sd-art-signal" cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
export const moving = (part, content) => `<g class="sd-art-${part}">${content}</g>`;
export const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join("");
export const orbit = (count, art) => repeat(count, (i) => `<g transform="rotate(${i * 360 / count} 32 32)">${art}</g>`);

function pairedArms([x, y, end = x]) {
  return both(wash(`M${x + .4} ${y}C${x - 7} ${y - 4} ${end - 8} ${y + 7} ${end + .4} ${y + 6}`));
}

function portrait([cx, scale], eyeY) {
  return {
    cx,
    transform: `translate(${cx} ${eyeY}) scale(${scale}) translate(-32 ${-eyeY})`,
    point: ([x, y]) => [cx + (x - 32) * scale, eyeY + (y - eyeY) * scale],
  };
}

export function form(name, label, {
  id = name, profile, top, cy, width = 16, base, baseX = 32, bottom = 49, radius,
  arm = [32 - width, cy + 6], head, back = "", front = "", marks = "",
}) {
  const hands = Array.isArray(arm) ? pairedArms(arm) : arm;
  const footArc = radius && { x: baseX, radius };
  return {
    name,
    label,
    id,
    head,
    portrait: head?.face && portrait(head.face, cy + 1),
    shape(body) {
      return {
        ...body, profile, top, cy, bottom,
        w: width + (body.w - 15.75) * 0.4,
        footWidth: base ?? width, footArc,
        lean: body.lean * 0.22,
      };
    },
    draw(body, colors, lineWidth, style) {
      const layer = (parts) => {
        const art = typeof parts === "function" ? parts(style, body) : parts;
        if (!art) return "";
        return `<g style="--who:${colors.line};color:var(--who)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${lineWidth}">${art}</g>`;
      };
      return { back: layer(back) + (body.arm ? layer(hands) : ""), front: layer(front), marks: layer(marks) };
    },
  };
}
