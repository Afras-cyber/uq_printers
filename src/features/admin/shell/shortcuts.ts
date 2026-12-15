// Plan §11.1 keyboard shortcuts: `/` focuses search, `g` then a letter goes to a section.
export const GO_TO: Record<string, string> = {
  d: "/admin",
  o: "/admin/orders",
  q: "/admin/quotes",
};

/** How long after `g` the second key still counts (ms). */
export const SEQUENCE_MS = 1500;

export type ShortcutKey = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** True when focus is in a text field: shortcuts must never steal typing. */
  typing: boolean;
};

export type ShortcutResult =
  | { type: "focusSearch" }
  | { type: "navigate"; href: string }
  | { type: "pending" }
  | { type: "none" };

/**
 * One key press → what to do. `pendingG` is when `g` was pressed (or null), `now` the time
 * of this press; the caller keeps the pending state when the result is `pending`.
 */
export function readShortcut(
  event: ShortcutKey,
  pendingG: number | null,
  now: number,
): ShortcutResult {
  if (event.typing || event.ctrlKey || event.metaKey || event.altKey) return { type: "none" };
  const key = event.key.toLowerCase();
  if (pendingG !== null && now - pendingG <= SEQUENCE_MS) {
    const href = GO_TO[key];
    return href ? { type: "navigate", href } : { type: "none" };
  }
  if (event.key === "/") return { type: "focusSearch" };
  if (key === "g") return { type: "pending" };
  return { type: "none" };
}
