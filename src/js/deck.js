/**
 * <section class="sd-deck" data-sd-deck> holds a strip of slides that snaps
 * (see deck.css). The strip's scroll position is the deck's only state: this
 * module reads it and writes aria-current on the slide in view, the count,
 * the progress bar, the ends of the previous and next buttons, and, for
 * data-sd-deck="page", the slide's id into the address.
 *
 *   data-sd-deck-go="first|prev|next|last"  a button that moves the deck
 *   data-sd-deck-count                      text "3 / 17"
 *   data-sd-deck-full                       a button that toggles full screen
 *
 * A control outside the deck names it with aria-controls. Keys move the deck
 * the focus is in; data-sd-deck="page" also takes them from anywhere on the page.
 */
import { getLabel } from "./labels.js";

const STEPS = {
  first: () => 0,
  prev: (at) => at - 1,
  next: (at) => at + 1,
  last: (at, count) => count - 1,
};

const KEYS = {
  ArrowRight: "next",
  ArrowLeft: "prev",
  PageDown: "next",
  PageUp: "prev",
  Home: "first",
  End: "last",
  " ": "next",
};
const MIRRORED = { ArrowRight: "prev", ArrowLeft: "next" };

const USES_KEYS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [popover], [role="slider"], [role="tablist"], [role="menu"], [role="listbox"], [role="tree"], [role="grid"], [role="radiogroup"], [data-sd-globe]';
const PRESSED_BY_SPACE = 'button, a[href], summary, [role="button"], [role="switch"], [role="checkbox"]';

const stripOf = (deck) => deck.querySelector(":scope > .sd-deck-slides");
const slidesOf = (deck) => [...(stripOf(deck)?.children ?? [])].filter((child) => child.classList.contains("sd-slide"));
const deckOf = (control) => control.closest("[data-sd-deck]") ?? document.getElementById(control.getAttribute("aria-controls") ?? "");

function indexIn(deck, count) {
  const strip = stripOf(deck);
  if (!strip?.clientWidth) return 0;
  return Math.min(count - 1, Math.round(Math.abs(strip.scrollLeft) / strip.clientWidth));
}

function attribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function setEnd(button, atEnd, deck) {
  if (button.disabled === atEnd) return;
  if (atEnd && button === document.activeElement) {
    const back = button.dataset.sdDeckGo === "next" || button.dataset.sdDeckGo === "last" ? "prev" : "next";
    deck.querySelector(`[data-sd-deck-go="${back}"]`)?.focus();
  }
  button.disabled = atEnd;
}

function sync(deck) {
  const slides = slidesOf(deck);
  if (!slides.length) return;
  const index = indexIn(deck, slides.length);
  const slide = slides[index];
  const at = String(index + 1);
  const count = String(slides.length);
  const moved = slide.getAttribute("aria-current") !== "true";
  for (const other of slides) attribute(other, "aria-current", other === slide ? "true" : null);

  for (const label of deck.querySelectorAll("[data-sd-deck-count]")) {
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
  for (const button of deck.querySelectorAll("button[data-sd-deck-go]")) {
    const to = STEPS[button.dataset.sdDeckGo]?.(index, slides.length);
    if (to !== undefined) setEnd(button, to === index || to < 0 || to >= slides.length, deck);
  }

  if (!moved) return;
  if (deck.dataset.sdDeck === "page" && slide.id && location.hash !== `#${slide.id}`) history.replaceState(history.state, "", `#${slide.id}`);
  deck.dispatchEvent(new CustomEvent("sd:deck", { bubbles: true, detail: { index, count: slides.length, slide } }));
}

/** Show a slide: its place from 0, its element or id, or "first", "prev", "next" or "last". */
export function goToSlide(deck, to) {
  const strip = stripOf(deck);
  const slides = slidesOf(deck);
  if (!strip || !slides.length) return;
  const at = indexIn(deck, slides.length);
  const index = typeof to === "number" ? to : STEPS[to] ? STEPS[to](at, slides.length) : slides.indexOf(typeof to === "string" ? document.getElementById(to) : to);
  if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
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
  if (document.fullscreenElement === deck) document.exitFullscreen();
  else deck.requestFullscreen?.().catch(() => {});
}

function onKeydown(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target instanceof Element ? event.target : null;
  const deck = target?.closest("[data-sd-deck]") ?? document.querySelector('[data-sd-deck="page"]');
  if (!deck || target?.closest(USES_KEYS)) return;
  if (event.key === " " && target?.closest(PRESSED_BY_SPACE)) return;
  const mirrored = getComputedStyle(deck).direction === "rtl" ? MIRRORED[event.key] : undefined;
  const step = event.key === " " && event.shiftKey ? "prev" : (mirrored ?? KEYS[event.key]);
  if (!step) return;
  event.preventDefault();
  goToSlide(deck, step);
}

function onScroll(event) {
  const strip = event.target;
  if (strip instanceof Element && strip.matches("[data-sd-deck] > .sd-deck-slides")) sync(strip.parentElement);
}

function onFullscreenChange() {
  for (const button of document.querySelectorAll("[data-sd-deck-full]")) {
    const deck = deckOf(button);
    if (deck) attribute(button, "aria-pressed", String(document.fullscreenElement === deck));
  }
}

let started = false;

/**
 * Bring every deck's count, bar and buttons in line with the slide in view,
 * and open the slide the address names. `init()` calls it; call it again
 * after adding a deck or slides. Safe to call twice.
 */
export function initDeck() {
  if (typeof document === "undefined") return;
  if (!started) {
    started = true;
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeydown);
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("fullscreenchange", onFullscreenChange);
    addEventListener("resize", () => document.querySelectorAll("[data-sd-deck]").forEach(sync), { passive: true });
  }
  for (const deck of document.querySelectorAll("[data-sd-deck]")) {
    for (const button of deck.querySelectorAll("[data-sd-deck-full]")) {
      if (!document.fullscreenEnabled) button.hidden = true;
      else attribute(button, "aria-pressed", String(document.fullscreenElement === deck));
    }
    const named = deck.dataset.sdDeck === "page" && location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    if (named && slidesOf(deck).includes(named)) goToSlide(deck, named);
    else sync(deck);
  }
}
