// Redraw without replacing what did not change: nodes that stay keep their focus, hover and running transitions,
// and a part that moves glides from where it was. Keys are id, data-key or data-breakout.
// A part with data-drawn fills itself (a chart, arc rings, a mascot): its attributes follow, its children are left alone.

const keyOf = (n) => (n.nodeType === 1 ? n.id || n.dataset.key || n.dataset.breakout || null : null);
const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName;
const still = matchMedia("(prefers-reduced-motion: reduce)");

export function stamp(node) {
  if (node.nodeType !== 1) return;
  node.rendered = node.getAttributeNames();
  for (const el of node.querySelectorAll("*")) el.rendered = el.getAttributeNames();
}

function attributes(from, to) {
  for (const name of from.rendered ?? []) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of to.attributes) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  from.rendered = to.getAttributeNames();
}

function patch(from, to) {
  if (from.nodeType !== 1) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  if (from === document.activeElement && from.matches("input, textarea, select")) return;
  attributes(from, to);
  if (from.hasAttribute("data-drawn")) return;
  children(from, to);
}

function children(from, to) {
  const keyed = new Map();
  for (const n of from.childNodes) if (keyOf(n)) keyed.set(keyOf(n), n);
  let cursor = from.firstChild;
  for (const next of [...to.childNodes]) {
    const key = keyOf(next);
    const match = key ? keyed.get(key) : cursor && !keyOf(cursor) && alike(cursor, next) ? cursor : null;
    if (!match || !alike(match, next)) {
      stamp(next);
      from.insertBefore(next, cursor);
      continue;
    }
    if (match === cursor) cursor = cursor.nextSibling;
    else from.insertBefore(match, cursor);
    keyed.delete(key);
    patch(match, next);
  }
  while (cursor) {
    const dead = cursor;
    cursor = cursor.nextSibling;
    dead.remove();
  }
}

const rects = (root) => new Map([...root.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, el.getBoundingClientRect()]));

/** Make host's content equal to html. Parts with data-key glide to their new place; new ones get data-new for one animation. */
export function morph(host, html) {
  const next = document.createElement("template");
  next.innerHTML = html;
  morphChildren(host, next.content);
}

export function morphChildren(host, content) {
  const before = still.matches ? null : rects(host);
  children(host, content);
  if (!before?.size) return;
  const positions = [...host.querySelectorAll("[data-key]")].map((el) => ({
    el, was: before.get(el.dataset.key), now: el.getBoundingClientRect(),
  }));
  for (const { el, was, now } of positions) {
    if (!was) {
      el.setAttribute("data-new", "");
      el.addEventListener("animationend", () => el.removeAttribute("data-new"), { once: true });
      continue;
    }
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  }
}
