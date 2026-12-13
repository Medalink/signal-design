import type { ArtName } from "../art.js";
import type { GhostEditorOptions, GhostId, GhostTint } from "../ghost/index.js";
export * from "../art.js";

export interface ArtLook {
  name: ArtName;
  id: string;
  tint: GhostTint | null;
}
export interface ArtEditorOptions extends Omit<GhostEditorOptions, "tint" | "onChange" | "onSave"> {
  name?: ArtName | undefined;
  subjects?: readonly ArtName[] | undefined;
  load?: ((name: ArtName) => { id?: GhostId; tint?: GhostTint | null } | null | undefined) | undefined;
  onChange?: ((look: ArtLook) => void) | undefined;
  onSave?: ((look: ArtLook) => void | Promise<void>) | undefined;
}
export interface ArtEditorHandle {
  readonly value: ArtLook;
  select(name: ArtName): void;
  update(options: Omit<ArtEditorOptions, "name" | "subjects">): void;
  destroy(): void;
}
export function mountArtEditor(root: HTMLElement, options?: ArtEditorOptions): ArtEditorHandle;
