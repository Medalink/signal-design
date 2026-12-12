/**
 * Shell structure flags. The CSS conditions parts of the shell on which other
 * parts exist. A :has() on the shell root would answer that, but Chromium
 * re-evaluates a :has() ancestor whenever a descendant is inserted or
 * removed, so every DOM change under the shell recalculated the whole page's
 * style. Instead the structure is mirrored into data attributes the CSS keys
 * on, and the attributes are written only when the structure changes:
 *
 *   .sd-shell
 *     data-has-sidebar        a direct .sd-sidebar child (phone drawer and
 *                             user-cell layout read it)
 *     data-has-user           a direct .sd-shell-user child (the user row and
 *                             the joined composer that fills it)
 *     data-has-call           a direct .sd-call child that is not hidden (the
 *                             call dock's grid row)
 *     data-has-topbar-label   .sd-shell-topbar holds a .sd-shell-topbar-label
 *                             (phones: the crumb chip then stands down)
 *   .sd-shell-main
 *     data-has-flush-dock     a direct .sd-shell-dock[data-flush] child
 *     data-has-composer-status  .sd-shell-dock holds a .sd-composer-status
 *   <html>
 *     data-sd-shell-status    any shell has a status bar (the toaster lives
 *                             outside the shell and cannot read --shell-status)
 *
 * A shell with no status bar also gets --shell-status: 0px inline, so a
 * peeking sidebar does not leave the bar's row of space below it.
 *
 * init() calls watchStructure for every shell and AppShell does the same; a
 * page that renders a shell by hand without either sets the attributes
 * itself.
 */

export const PHONE = "(max-width: 47.99rem)";
export const CURRENT_DRAWER_ITEM = ':is(.sd-rail-item, .sd-rail-tile, .sd-sidebar-link)[aria-current]:not([aria-current="false"])';

/** Write a data attribute only when it changes, so a sync never recalculates style. */
function flag(el, name, on) {
  const had = el.hasAttribute(`data-${name}`);
  if (on && !had) el.setAttribute(`data-${name}`, "");
  else if (!on && had) el.removeAttribute(`data-${name}`);
}

/** Mirror one shell's (or one .sd-shell-main's) structure into attributes. */
export function syncStructure(shell) {
  if (shell.classList.contains("sd-shell")) {
    flag(shell, "has-sidebar", !!shell.querySelector(":scope > .sd-sidebar"));
    flag(shell, "has-user", !!shell.querySelector(":scope > .sd-shell-user"));
    flag(shell, "has-call", !!shell.querySelector(":scope > .sd-call:not([hidden])"));
    flag(shell, "has-topbar-label", !!shell.querySelector(":scope > .sd-shell-topbar > .sd-shell-topbar-label"));
    const hasStatus = !!shell.querySelector(":scope > .sd-shell-status");
    if (hasStatus) shell.style.removeProperty("--shell-status");
    else shell.style.setProperty("--shell-status", "0px");
    const root = document.documentElement;
    if (hasStatus || document.querySelector(".sd-shell > .sd-shell-status")) root.setAttribute("data-sd-shell-status", "");
    else root.removeAttribute("data-sd-shell-status");
  }
  for (const main of shell.querySelectorAll(".sd-shell-main")) {
    flag(main, "has-flush-dock", !!main.querySelector(":scope > .sd-shell-dock[data-flush]"));
    flag(main, "has-composer-status", !!main.querySelector(":scope > .sd-shell-dock > .sd-composer-status"));
  }
}

const watched = new WeakSet();

/**
 * Sync a shell's structure now and keep it synced. The observer fires on
 * every insert or remove under the shell but only reads; the attribute writes
 * above happen just when a part is added or taken away.
 */
export function watchStructure(shell) {
  if (watched.has(shell)) return;
  watched.add(shell);
  syncStructure(shell);
  new MutationObserver(() => syncStructure(shell)).observe(shell, {
    childList: true,
    subtree: true,
    attributeFilter: ["data-flush", "hidden"],
  });
}
