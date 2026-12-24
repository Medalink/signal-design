import type { Ability, SlotState } from "./types.js";

export function renderSlot(el: HTMLElement | null, slot: SlotState, now?: number): void;
export function setSlotTooltip(el: HTMLElement | null, ability: Ability | null): void;
export function hideSlotTooltip(): void;
export function initActionBars(): void;
