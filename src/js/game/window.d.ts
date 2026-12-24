export interface CloseWindowOptions {
  restoreFocus?: boolean;
  instant?: boolean;
}

export function moveWindow(target: string | HTMLDialogElement | HTMLElement, left: number, top: number): void;
export function openWindow(target: string | HTMLDialogElement | HTMLElement, anchor?: Element): HTMLDialogElement | HTMLElement | null;
export function closeWindow(target: string | HTMLDialogElement | HTMLElement, options?: CloseWindowOptions): HTMLDialogElement | HTMLElement | null;
export function initWindows(): void;
