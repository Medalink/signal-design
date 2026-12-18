/**
 * Signal JS. Optional: every component works as static HTML, and this adds
 * behavior to the ones that need it. All listeners are delegated on the
 * document, so markup added later works without calling init again.
 *
 *   import { init, toast, hotkeys } from "signal-design/js";
 *   init();
 */
import { onDialogClick, onDialogKeydown } from "./dialog.js";
import { onPopoverClick, onPopoverBeforeToggle, onPopoverToggle, onMenuKeydown, repositionOpen } from "./popover.js";
import { onTabClick, onTabKeydown, initTabs } from "./tabs.js";
import { onToastClick } from "./toast.js";
import { onTipOver, onTipOut, onTipKeydown, hideTooltip } from "./tooltip.js";
import { onKeyAttr, isKey } from "./hotkeys.js";
import { onControlsClick, onDrag } from "./controls.js";
import { onThemeClick, restoreTheme, cycleTheme } from "./theme.js";
import { onFontClick, restoreFont } from "./font.js";
import { onShellClick, onShellKeydown, onShellPointerdown, initShell } from "./shell.js";
import { onRainClick, initRain } from "./rain.js";
import { initFps } from "./fps.js";
import { initTelemetry } from "./telemetry.js";
import { initOrnaments } from "./ornaments.js";
import { initArt, onMascotClick } from "./art.js";
import { initScrollbars } from "./scrollbars.js";
import { initPredict } from "./predict.js";
import { initGlow } from "./glow.js";
import { initScrollTabs } from "./scrolltabs.js";
import { initKeyboard } from "./keyboard.js";
import { initRelativeTime } from "./reltime.js";
import { onWindowClick, onWindowDblClick, onWindowMouseDown, initWindow } from "./window.js";
import { onListboxInput, onListboxKeydown, onListboxClick, initPalettes } from "./listbox.js";
import { onInputsKeydown, onInputsClick, onInputsInput, onShortcutsKey, initInputs } from "./inputs.js";
import { onConversationClick, onConversationInput, onConversationKeydown, onSuggestClick, onContextMenu, onContextMenuKey, onPressDown, onPressMove, onPressUp, onPressTouchEnd, initConversation } from "./conversation.js";
import { initConfirm, onConfirmInput, onConfirmKeydown, onConfirmClose } from "./confirm.js";
import { initGlobe, onGlobeClick } from "./globe.js";
import { onPinmap, onPinmapControl } from "./pinmap.js";
import { initArcs } from "./arcs.js";
import { initParticles } from "./particles.js";
import { initDecor } from "./decor.js";
import { initDeck } from "./deck.js";
import { onInputHintInput, onInputHintClick, onInputHintReset, initInputHints } from "./input-hint.js";
import { onSortClick, onSortKeydown, onSortPointerdown, onSortPointermove, onSortPointerup, onSortDragstart } from "./sort.js";

export { openDialog, closeDialog } from "./dialog.js";
export { selectTab } from "./tabs.js";
export { toast } from "./toast.js";
export { setLabels, getLabel, DEFAULT_LABELS } from "./labels.js";
export { hotkeys, keyOf } from "./hotkeys.js";
export { mountCountdown } from "./countdown.js";
export { mountJson } from "./json.js";
export { mountStream, ALERT_KINDS } from "./broadcast.js";
export { renderScene, sceneSlots, SCENE_TABLE, SCENE_LAYERS, SCENE_FIELDS } from "./scenes.js";

export { mountFeed } from "./feed.js";
export { mountPie } from "./pie.js";
export { mountSalesTrend } from "./sales-trend.js";
export { mountNet } from "./net.js";
export { mountReplay } from "./replay/index.js";
export { mountLinkGraph } from "./linkgraph.js";
export { mountMachine, defineKind, machineKinds } from "./machine.js";
export { mountGlobe, getGlobe } from "./globe.js";
export { mountPinmap } from "./pinmap.js";
export { mountArcs, initArcs, ARC_STATES, ARC_LINES } from "./arcs.js";
export { mountParticles, initParticles } from "./particles.js";
export { mountDecor, initDecor, decorLevel, decorMeter, decorQuality, DECOR_KINDS, DECOR_COLORS, DECOR_TEXT, DECOR_VOICES, DECOR_FATES } from "./decor.js";
export { initDeck, goToSlide } from "./deck.js";
export { linkQuality, linkLoad, linkEase, linkTier, LINK_TIERS } from "./link.js";
export { mountLivingTable } from "./living-table.js";
export { setExpanded } from "./controls.js";
export { setTheme, getTheme, restoreTheme, cycleTheme, THEMES } from "./theme.js";
export { setFont, getFont, restoreFont, FONTS } from "./font.js";
export { place } from "./position.js";
export { setSidebar, setSidebarWidth, setAside, setDrawer, selectSection, nudgeTile } from "./shell.js";
export { rain, mountRain } from "./rain.js";
export { fps } from "./fps.js";
export { initTelemetry, mountTelemetry, updateTelemetry } from "./telemetry.js";
export { paintOrnaments, ornamentShapes, ORNAMENT_STYLES } from "./ornaments.js";
export { ornamentArt, ORNAMENT_ART } from "./ornament-art.js";
export * from "./art/index.js";
export { setScrollbars, initScrollbars } from "./scrollbars.js";
export { initKeyboard } from "./keyboard.js";
export { watchStructure } from "./shell-structure.js";
export { initRelativeTime, syncRelativeTimes, formatRelativeTime, formatExactTimestamp } from "./reltime.js";
export { initSweep } from "./sweep.js";
export { initPredict, predict, prefetch, prerender } from "./predict.js";
export { initGlow, flashGlow } from "./glow.js";
export { setOptions, filterList } from "./listbox.js";
export { drawSpark } from "./inputs.js";
export { initInputHints, findWhitespaceIssues, cleanWhitespace } from "./input-hint.js";
export { windowAction } from "./window.js";
export { initConfirm, syncConfirm } from "./confirm.js";

let started = false;

/**
 * @param {{ theme?: boolean, font?: boolean, scrollbars?: "auto" | "always" }} [opts]
 *   theme: restore the saved theme (default true)
 *   font: restore the saved text font (default true)
 *   scrollbars: "auto" hides them 2s after scrolling stops (default)
 *   themeKey: the shortcut that steps the theme on every page (default
 *     "shift+t"); pass "" to turn it off
 */
export function init({ theme = true, font = true, scrollbars = "auto", themeKey = "shift+t" } = {}) {
  if (theme) restoreTheme(document.documentElement.dataset.theme || "ink");
  if (font) restoreFont(document.documentElement.dataset.font);
  initScrollbars(scrollbars);
  initKeyboard();
  initPredict();
  initGlow();
  initTabs();
  initShell();
  initRain();
  initGlobe();
  initArcs();
  initParticles();
  initDecor();
  initDeck();
  initFps();
  initTelemetry();
  initOrnaments();
  initArt();
  initConversation();
  initPalettes();
  initInputs();
  initInputHints();
  initWindow();
  initScrollTabs();
  initConfirm();
  initRelativeTime();
  if (started) return;
  started = true;

  document.addEventListener("click", (event) => {
    onThemeClick(event);
    onFontClick(event);
    onDialogClick(event);
    onPopoverClick(event);
    onTabClick(event);
    onToastClick(event);
    onControlsClick(event);
    onShellClick(event);
    onRainClick(event);
    onGlobeClick(event);
    onPinmapControl(event);
    onPinmap(event);
    onConversationClick(event);
    onListboxClick(event);
    onWindowClick(event);
    onInputsClick(event);
    onInputHintClick(event);
    onSuggestClick(event);
    onMascotClick(event);
    onSortClick(event);
  });
  document.addEventListener("keydown", (event) => {
    onSortKeydown(event);
    onPinmap(event);
    onListboxKeydown(event);
    onConfirmKeydown(event);
    onInputsKeydown(event);
    onShortcutsKey(event);
    onConversationKeydown(event);
    onContextMenuKey(event);
    onDialogKeydown(event);
    onShellKeydown(event);
    onTabKeydown(event);
    onMenuKeydown(event);
    onTipKeydown(event);
    onKeyAttr(event);
    // Shift+T steps the theme on every page, unless a [data-sd-key] took it.
    if (themeKey && isKey(event, themeKey)) {
      event.preventDefault();
      cycleTheme();
    }
  });
  // toggle does not bubble; capture catches every popover.
  document.addEventListener("beforetoggle", onPopoverBeforeToggle, true);
  document.addEventListener("toggle", onPopoverToggle, true);
  document.addEventListener("pointerover", onTipOver);
  document.addEventListener("pointerout", onTipOut);
  document.addEventListener("focusin", onTipOver);
  document.addEventListener("focusout", onTipOut);
  for (const type of ["wheel", "pointerdown", "sd:pinmap-zoom"]) {
    document.addEventListener(type, hideTooltip, { passive: true, capture: true });
  }
  for (const type of ["dragover", "dragleave", "drop"]) document.addEventListener(type, onDrag);
  addEventListener("scroll", () => (repositionOpen(), hideTooltip()), { passive: true, capture: true });
  addEventListener("resize", repositionOpen, { passive: true });
  document.addEventListener("input", (event) => {
    onConversationInput(event);
    onListboxInput(event);
    onInputsInput(event);
    onConfirmInput(event);
    onInputHintInput(event);
  });
  document.addEventListener("close", onConfirmClose, true);
  document.addEventListener("change", onInputHintInput);
  document.addEventListener("reset", onInputHintReset);
  document.addEventListener("pointerdown", onShellPointerdown);
  document.addEventListener("pointerdown", onPressDown, { passive: true });
  document.addEventListener("pointermove", onPressMove, { passive: true });
  for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, onPressUp);
  document.addEventListener("pointerdown", onSortPointerdown);
  document.addEventListener("pointerdown", onPinmap);
  document.addEventListener("dblclick", onPinmap);
  document.addEventListener("focusin", onPinmap);
  document.addEventListener("wheel", onPinmap, { passive: false });
  document.addEventListener("pointermove", onSortPointermove);
  for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, onSortPointerup);
  document.addEventListener("dragstart", onSortDragstart);
  document.addEventListener("touchend", onPressTouchEnd, { passive: false });
  document.addEventListener("contextmenu", onContextMenu);
  document.addEventListener("mousedown", onWindowMouseDown);
  document.addEventListener("dblclick", onWindowDblClick);
}
