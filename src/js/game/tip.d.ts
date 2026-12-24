export type TipMode = "hover" | "focus" | "click";
export type TipSide = "bottom" | "top" | "left" | "right";
export type TipAlign = "start" | "center" | "end";

export interface TipOptions {
  id?: string;
  className?: string;
  mode?: TipMode;
  side?: TipSide;
  align?: TipAlign;
  offset?: number;
  attrs?: Record<string, string | null | undefined>;
  bare?: boolean;
  force?: boolean;
  onClose?: () => void;
}

export function showTip(
  anchor: Element | null,
  content: Node | Node[] | string,
  options?: TipOptions,
): HTMLDivElement | null;
export function hideTip(owner?: Element | null): void;
export function getTipElement(owner?: Element | null): HTMLDivElement | null;
export function getTipOwner(): Element | null;
export function getTipMode(): TipMode | null;
export function isTipPinned(owner?: Element | null): boolean;
