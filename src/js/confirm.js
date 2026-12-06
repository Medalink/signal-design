/**
 * Typed confirmation: a dangerous action unlocks only when the input holds the exact phrase.
 *
 *   <dialog class="sd-dialog sd-dialog-sm sd-confirm" data-sd-confirm="prod-cluster"> …
 *     <input data-sd-confirm-input>
 *     <button data-sd-confirm-action data-sd-close="delete" disabled>Delete</button>
 *   </dialog>
 *
 * The match is exact: no trimming, no case folding. The dialog starts locked again each time it closes.
 */
const INPUT = "[data-sd-confirm-input]";

export function syncConfirm(root) {
  const input = root.querySelector(INPUT);
  if (!input) return false;
  const phrase = root.dataset.sdConfirm ?? "";
  const matched = phrase !== "" && input.value === phrase;
  for (const action of root.querySelectorAll("[data-sd-confirm-action]")) action.disabled = !matched;
  root.dataset.matched = String(matched);
  return matched;
}

export function initConfirm(root = document) {
  for (const el of root.querySelectorAll("[data-sd-confirm]")) syncConfirm(el);
}

export function onConfirmInput(event) {
  const root = event.target.closest?.(`[data-sd-confirm]`);
  if (root && event.target.matches?.(INPUT)) syncConfirm(root);
}

export function onConfirmKeydown(event) {
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229 || !event.target.matches?.(INPUT)) return;
  const root = event.target.closest("[data-sd-confirm]");
  if (!root) return;
  event.preventDefault();
  if (syncConfirm(root)) root.querySelector("[data-sd-confirm-action]:not(:disabled)")?.click();
}

export function onConfirmClose(event) {
  const dialog = event.target;
  if (!(dialog instanceof HTMLDialogElement)) return;
  const root = dialog.matches("[data-sd-confirm]") ? dialog : dialog.querySelector("[data-sd-confirm]");
  if (!root) return;
  for (const input of root.querySelectorAll(INPUT)) input.value = "";
  syncConfirm(root);
}
