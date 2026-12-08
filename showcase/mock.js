import { icon } from "../src/js/icons.js";

export const readParam = (key) => new URLSearchParams(location.search).get(key);

export function writeParam(key, value) {
  const url = new URL(location.href);
  url.searchParams.set(key, value);
  history.replaceState(null, "", url);
}

export const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function merge(target, patch) {
  for (const [key, value] of Object.entries(patch)) target[key] = isPlain(value) && isPlain(target[key]) ? merge(target[key], value) : value;
  return target;
}

export function same(a, b) {
  if (isPlain(a) && isPlain(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => key in b && same(a[key], b[key]));
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => same(value, b[i]));
  return a === b;
}

export const attr = (el, name, value) => {
  const next = value === null || value === false || value === undefined ? null : value === true ? "" : String(value);
  if (el.getAttribute(name) === next) return;
  if (next === null) el.removeAttribute(name);
  else el.setAttribute(name, next);
};
export const prop = (el, name, value) => {
  const next = value === null || value === undefined ? "" : String(value);
  if (el.style.getPropertyValue(name) === next) return;
  if (next === "") el.style.removeProperty(name);
  else el.style.setProperty(name, next);
};
export const text = (el, value) => {
  if (el.textContent !== value) el.textContent = value;
};
export const show = (el, on) => {
  if (el.hidden === on) el.hidden = !on;
};

export function setIcon(parent, name) {
  const svg = parent.querySelector(":scope > svg");
  if (!name || svg.dataset.icon === name) return;
  svg.insertAdjacentHTML("afterend", icon(name));
  svg.remove();
}

export function sceneMenu(scenes, key) {
  let group = "";
  let html = "";
  for (const [id, s] of Object.entries(scenes)) {
    if (s.group && s.group !== group) {
      group = s.group;
      html += `<div class="sd-menu-label" role="presentation">${group}</div>`;
    }
    html += `<button type="button" role="menuitemradio" aria-checked="false" data-${key}="${id}">${s.label}${s.real ? "" : ' <span class="sd-menu-hint">Not in Whisper yet</span>'}</button>`;
  }
  return html;
}
