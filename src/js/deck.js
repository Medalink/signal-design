/**
 * <section class="sd-deck" data-sd-deck> holds a strip of slides that snaps
 * (see deck.css). The strip's scroll position is the deck's only state: this
 * module reads it and writes aria-current on the slide in view, the count,
 * the progress bar, the ends of the previous and next buttons, and, for
 * data-sd-deck="page", the slide's id into the address. A slide with
 * tabindex="0" can be scrolled from the keyboard, the focus moves with the
 * deck when it was inside the slide that left, however the deck moved, and
 * the deck moves to a slide that takes the focus out of view, as Tab does in
 * Chromium. A slide shows its focus ring when Tab reached it, or when the
 * focus came straight from a slide that showed one. A slide that takes the
 * focus any other way (a click, a link, a script) gets data-focus="moved"
 * until the focus leaves, and the CSS shows no ring on it. In a deck with
 * data-enter, a key or a button also writes data-arrived on the slide it cuts
 * to, which the CSS animates in; the attribute is removed when another slide
 * is in view.
 *
 *   data-sd-deck-go="first|prev|next|last"  a button that moves the deck
 *   data-sd-deck-count                      text "3 / 17"
 *   data-sd-deck-full                       a button that toggles full screen
 *
 * A control outside the deck names it with aria-controls. Keys move the deck
 * the focus is in; data-sd-deck="page" also takes them from anywhere on the
 * page, so a page holds one such deck. F toggles full screen in a deck that
 * has a data-sd-deck-full button.
 */
import { getLabel } from "./labels.js";

const STEPS = {
  first: () => 0,
  prev: (at) => at - 1,
  next: (at) => at + 1,
  last: (at, count) => count - 1,
};

const KEYS = {
  ArrowRight: { step: "next", axis: "x" },
  ArrowLeft: { step: "prev", axis: "x" },
  PageDown: { step: "next", axis: "y", page: 1 },
  PageUp: { step: "prev", axis: "y", page: -1 },
  " ": { step: "next", axis: "y", page: 1 },
  "shift+ ": { step: "prev", axis: "y", page: -1 },
  Home: { step: "first" },
  End: { step: "last" },
};
const MIRRORED = { next: "prev", prev: "next" };

const USES_KEYS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [popover], [role="slider"], [role="tablist"], [role="menu"], [role="listbox"], [role="tree"], [role="grid"], [role="radiogroup"], [data-sd-globe]';
const PRESSED_BY_SPACE = 'button, a[href], summary, [role="button"], [role="switch"], [role="checkbox"]';

const stripOf = (deck) => deck.querySelector(":scope > .sd-deck-slides");
const slidesOf = (deck) => [...(stripOf(deck)?.children ?? [])].filter((child) => child.classList.contains("sd-slide"));
const deckOf = (control) => control.closest("[data-sd-deck]") ?? document.getElementById(control.getAttribute("aria-controls") ?? "");

function controlsOf(deck, selector) {
  const inside = [...deck.querySelectorAll(selector)];
  if (!deck.id) return inside;
  const named = document.querySelectorAll(`${selector}[aria-controls="${CSS.escape(deck.id)}"]`);
  return [...inside, ...[...named].filter((control) => !deck.contains(control))];
}

function indexIn(deck, count) {
  const strip = stripOf(deck);
  if (!strip?.clientWidth) return 0;
  return Math.min(count - 1, Math.round(Math.abs(strip.scrollLeft) / strip.clientWidth));
}

function attribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function addressTarget() {
  if (location.hash.length < 2) return null;
  const raw = location.hash.slice(1);
  try {
    return document.getElementById(decodeURIComponent(raw));
  } catch {
    return document.getElementById(raw);
  }
}

function syncEnds(deck, slides, index) {
  const buttons = controlsOf(deck, "button[data-sd-deck-go]").map((button) => {
    const to = STEPS[button.dataset.sdDeckGo]?.(index, slides.length);
    return { button, atEnd: to === undefined ? button.disabled : to === index || to < 0 || to >= slides.length };
  });
  for (const { button, atEnd } of buttons) if (!atEnd) button.disabled = false;
  for (const { button, atEnd } of buttons) {
    if (!atEnd || button.disabled) continue;
    if (button === document.activeElement) (buttons.find((other) => !other.atEnd)?.button ?? slides[index]).focus({ preventScroll: true });
    button.disabled = true;
  }
}

function sync(deck) {
  const slides = slidesOf(deck);
  if (!slides.length) return;
  const index = indexIn(deck, slides.length);
  const slide = slides[index];
  const at = String(index + 1);
  const count = String(slides.length);
  const before = slides.find((other) => other.getAttribute("aria-current") === "true");
  for (const other of slides) attribute(other, "aria-current", other === slide ? "true" : null);

  for (const label of controlsOf(deck, "[data-sd-deck-count]")) {
    const text = getLabel("deck.count", { at, count });
    if (label.textContent !== text) label.textContent = text;
  }
  for (const bar of deck.querySelectorAll(":scope > .sd-deck-bar .sd-progress")) {
    attribute(bar, "aria-valuemin", "1");
    attribute(bar, "aria-valuemax", count);
    attribute(bar, "aria-valuenow", at);
    attribute(bar, "aria-valuetext", getLabel("deck.slide", { at, count }));
    const value = String((100 * (index + 1)) / slides.length);
    if (bar.style.getPropertyValue("--value") !== value) bar.style.setProperty("--value", value);
  }
  syncEnds(deck, slides, index);

  if (before === slide) return;
  const focused = document.activeElement?.closest(".sd-slide");
  if (focused && focused !== slide && stripOf(deck).contains(focused)) slide.focus({ preventScroll: true });
  for (const other of slides) if (other !== slide) attribute(other, "data-arrived", null);
  if (before && deck.dataset.sdDeck === "page" && slide.id && !slide.contains(addressTarget())) {
    history.replaceState(history.state, "", `#${encodeURIComponent(slide.id)}`);
  }
  deck.dispatchEvent(new CustomEvent("sd:deck", { bubbles: true, detail: { index, count: slides.length, slide } }));
}

/**
 * Show a slide: its place from 0, its element, its id, or "first", "prev",
 * "next" or "last". Those four words are steps even when a slide has one as
 * its id; pass that slide's element instead.
 */
export function goToSlide(deck, to) {
  const strip = stripOf(deck);
  const slides = slidesOf(deck);
  if (!strip || !slides.length) return;
  const at = indexIn(deck, slides.length);
  const step = typeof to === "string" && Object.hasOwn(STEPS, to) ? STEPS[to] : null;
  const index = typeof to === "number" ? to : step ? step(at, slides.length) : slides.indexOf(typeof to === "string" ? document.getElementById(to) : to);
  if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
  if (index !== at && strip.clientWidth && deck.hasAttribute("data-enter")) attribute(slides[index], "data-arrived", "");
  strip.scrollTo({ left: slides[index].offsetLeft - slides[0].offsetLeft, behavior: "instant" });
  sync(deck);
}

const focusClickedButtonInSafariToo = (button) => button.focus({ preventScroll: true });

function onClick(event) {
  const control = event.target instanceof Element ? event.target.closest("[data-sd-deck-go], [data-sd-deck-full]") : null;
  const deck = control && deckOf(control);
  if (!deck) return;
  if (control.hasAttribute("data-sd-deck-go")) {
    focusClickedButtonInSafariToo(control);
    return goToSlide(deck, control.dataset.sdDeckGo);
  }
  toggleFullScreen(deck);
}

function toggleFullScreen(deck) {
  if (document.fullscreenElement === deck) document.exitFullscreen();
  else deck.requestFullscreen?.().catch(() => {});
}

function scrolls(element, axis) {
  const style = getComputedStyle(element);
  if (axis === "x") return element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(style.overflowX);
  return element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(style.overflowY);
}

function scrollerBetween(target, slide, axis) {
  for (let element = target; element && element !== slide; element = element.parentElement) {
    if (scrolls(element, axis)) return true;
  }
  return false;
}

function hasRoomToPage(slide, page) {
  if (!scrolls(slide, "y")) return false;
  return page > 0 ? slide.scrollTop + slide.clientHeight < slide.scrollHeight - 1 : slide.scrollTop > 0;
}

function onKeydown(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const letter = /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() : event.code === "KeyF" ? "f" : "";
  const full = letter === "f" && !event.shiftKey && !event.repeat && !event.isComposing;
  const key = KEYS[event.shiftKey && event.key === " " ? "shift+ " : event.key];
  if (!key && !full) return;
  const target = event.target instanceof Element ? event.target : null;
  const deck = target?.closest("[data-sd-deck]") ?? document.querySelector('[data-sd-deck="page"]');
  if (!deck) return;
  const owner = target?.closest(USES_KEYS);
  if (owner && !owner.contains(deck)) return;
  if (full) {
    if (!document.fullscreenEnabled || !controlsOf(deck, "[data-sd-deck-full]").length) return;
    event.preventDefault();
    return toggleFullScreen(deck);
  }
  if (event.key === " " && target?.closest(PRESSED_BY_SPACE)) return;

  const slides = slidesOf(deck);
  if (!slides.length) return;
  const slide = slides[indexIn(deck, slides.length)];
  if (key.axis && target && slide.contains(target) && scrollerBetween(target, slide, key.axis)) return;
  event.preventDefault();
  if (key.page && hasRoomToPage(slide, key.page)) return slide.scrollBy({ top: key.page * slide.clientHeight * 0.9 });
  const mirrored = key.axis === "x" && getComputedStyle(deck).direction === "rtl";
  goToSlide(deck, mirrored ? MIRRORED[key.step] : key.step);
}

function followFocus(event) {
  const target = event.target instanceof Element ? event.target : null;
  if (!target || target.closest("dialog, [popover]")) return;
  const slide = target.closest(".sd-slide");
  const deck = slide?.parentElement?.matches("[data-sd-deck] > .sd-deck-slides") ? slide.parentElement.parentElement : null;
  if (!deck) return;
  const slides = slidesOf(deck);
  if (slides[indexIn(deck, slides.length)] !== slide) goToSlide(deck, slide);
  else if (slide.getAttribute("aria-current") !== "true") sync(deck);
}

function onScroll(event) {
  const strip = event.target;
  if (strip instanceof Element && strip.matches("[data-sd-deck] > .sd-deck-slides")) sync(strip.parentElement);
}

function syncFullButtons(deck) {
  for (const button of controlsOf(deck, "[data-sd-deck-full]")) {
    if (!document.fullscreenEnabled) button.hidden = true;
    else attribute(button, "aria-pressed", String(document.fullscreenElement === deck));
  }
}

const everyDeck = (run) => document.querySelectorAll("[data-sd-deck]").forEach(run);

let started = false;

const KEYS_THAT_MOVE_NO_FOCUS = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "Process"]);
let reachedWithTab = false;
let ringLeftASlide = false;
function noteKey(event) {
  if (!KEYS_THAT_MOVE_NO_FOCUS.has(event.key)) reachedWithTab = event.key === "Tab";
}
function notePointer() {
  reachedWithTab = false;
  ringLeftASlide = false;
}
const slideOfADeck = (target) => (target instanceof Element && target.matches("[data-sd-deck] > .sd-deck-slides > .sd-slide") ? target : null);
function onFocusIn(event) {
  const slide = slideOfADeck(event.target);
  if (slide && !reachedWithTab && !ringLeftASlide) attribute(slide, "data-focus", "moved");
  ringLeftASlide = false;
}
function onFocusOut(event) {
  const slide = slideOfADeck(event.target);
  if (!slide) return;
  ringLeftASlide = !slide.hasAttribute("data-focus");
  attribute(slide, "data-focus", null);
}

/**
 * Bring every deck's count, bar and buttons in line with the slide in view,
 * and open the slide the address names, or the slide that holds the element
 * it names. `init()` calls it; call it again after adding a deck or slides.
 * Safe to call twice.
 */
export function initDeck() {
  if (typeof document === "undefined") return;
  if (!started) {
    started = true;
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", noteKey, true);
    document.addEventListener("pointerdown", notePointer, true);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("keydown", onKeydown);
    document.addEventListener("focusin", followFocus);
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("fullscreenchange", () => everyDeck(syncFullButtons));
    addEventListener("resize", () => everyDeck(sync), { passive: true });
  }
  everyDeck((deck) => {
    syncFullButtons(deck);
    const named = deck.dataset.sdDeck === "page" ? addressTarget()?.closest(".sd-slide") : null;
    if (named && slidesOf(deck).includes(named)) goToSlide(deck, named);
    else sync(deck);
  });
}
