export interface InspectorOptions {
  /** Key combo that toggles the panel, as `hotkeys` writes it. Default `alt+shift+i`. */
  shortcut?: string;
  /** Show the panel right away. Default `false`. */
  open?: boolean;
}

export interface InspectorFinding {
  /** The rule that failed: `corners`, `shadows`, `type`, `primary`, `label`, `overflow` or `target`. */
  rule: string;
  message: string;
  element: Element;
}

export interface Inspector {
  open(): void;
  /** Hides the panel and removes the highlights. */
  close(): void;
  toggle(): void;
  /** Runs Signal's page rules on the live page, outlines each offender and returns the findings. */
  scan(): InspectorFinding[];
  /** Removes the highlights and the findings list. */
  clear(): void;
  /** Removes the panel, its style, the highlights and every listener. */
  dispose(): void;
}

/**
 * A floating panel for development: switch theme and font live, and scan the
 * page for the rules `signal-design check` enforces. Opt-in, so nothing ships
 * unless this module is imported. Calling it again returns the same inspector.
 */
export function mountInspector(options?: InspectorOptions): Inspector;
