export function createHudSheets(root) {
  const sheetDialog = root.querySelector("#hud-sheet");
  const sheetTitle = root.querySelector("#hud-sheet-title");
  const sheetBody = root.querySelector("#hud-sheet-body");
  const sheetClose = root.querySelector("#hud-sheet-close");
  const dockButtons = [...root.querySelectorAll("[data-hud-sheet]")];

  const entries = new Map();
  let activeKey = null;
  let returnFocusEl = null;

  function register(key, title, el, opts = {}) {
    if (!el || !el.parentElement) return;
    const marker = document.createComment(`hud-slot:${key}`);
    el.before(marker);
    entries.set(key, {
      key,
      title,
      el,
      marker,
      fullscreen: Boolean(opts.fullscreen),
      onOpen: opts.onOpen ?? null,
      onClose: opts.onClose ?? null,
    });
  }

  function registerWindow(key, title, el, opts = {}) {
    register(`win:${key}`, title, el, { fullscreen: true, ...opts });
  }

  register("chat", "Chat", root.querySelector("#hud-chat"));
  register("meters", "Meters", root.querySelector("#hud-meters-panel"));
  register("map", "Minimap", root.querySelector("#hud-minimap-panel"));
  register("tracker", "Quests", root.querySelector("#hud-tracker"));
  register("party", "Group", root.querySelector("#hud-group-panel"));
  register("menu", "Windows", root.querySelector("#hud-menu-strip"));

  function restoreActive() {
    if (!activeKey) return;
    const entry = entries.get(activeKey);
    if (entry && entry.marker.parentNode) {
      entry.marker.after(entry.el);
      entry.onClose?.();
    }
    delete sheetDialog.dataset.fullscreen;
    for (const btn of dockButtons) {
      btn.setAttribute("aria-pressed", "false");
    }
    const target = returnFocusEl;
    returnFocusEl = null;
    activeKey = null;
    if (target instanceof HTMLElement && target.isConnected && target.offsetParent !== null) {
      target.focus({ preventScroll: true });
    }
  }

  function closeTop() {
    if (sheetDialog?.open) {
      sheetDialog.close();
      return true;
    }
    return false;
  }

  function openSheet(key, opener) {
    if (!sheetDialog || !sheetBody || !sheetTitle) return;
    if (activeKey === key && sheetDialog.open) {
      sheetDialog.close();
      return;
    }
    const entry = entries.get(key);
    if (!entry) return;
    const prevOpener = returnFocusEl;
    if (sheetDialog.open) restoreActive();
    returnFocusEl = opener instanceof Element ? opener : prevOpener ?? dockButtons.find((b) => b.dataset.hudSheet === key) ?? null;
    activeKey = key;
    if (entry.fullscreen) sheetDialog.dataset.fullscreen = "true";
    else delete sheetDialog.dataset.fullscreen;
    sheetTitle.textContent = entry.title;
    sheetBody.textContent = "";
    sheetBody.append(entry.el);
    for (const btn of dockButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.hudSheet === key));
    }
    if (!sheetDialog.open) sheetDialog.showModal();
    entry.onOpen?.();
  }

  function openWindowSheet(key, opener) {
    openSheet(`win:${key}`, opener);
  }

  for (const btn of dockButtons) {
    btn.addEventListener("click", () => openSheet(btn.dataset.hudSheet));
  }

  sheetClose?.addEventListener("click", () => sheetDialog?.close());
  sheetDialog?.addEventListener("close", restoreActive);
  sheetDialog?.addEventListener("click", (e) => {
    if (e.target === sheetDialog) sheetDialog.close();
  });

  const mqDesktop = matchMedia("(min-width: 64rem)");
  function onResize() {
    if (mqDesktop.matches && sheetDialog?.open) {
      sheetDialog.close();
    }
  }
  mqDesktop.addEventListener("change", onResize);

  return {
    registerWindow,
    openSheet,
    openWindowSheet,
    closeTop,
    getActiveKey: () => activeKey,
    isOpen: () => Boolean(sheetDialog?.open),
    destroy() {
      if (sheetDialog?.open) sheetDialog.close();
      mqDesktop.removeEventListener("change", onResize);
    },
  };
}
