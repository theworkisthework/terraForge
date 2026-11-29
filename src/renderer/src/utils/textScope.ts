/**
 * Marks read-only text (like the console log) whose own text Ctrl+A and Ctrl+C
 * should act on while it has focus, instead of the canvas's Select All and
 * Copy.
 */
export const TEXT_SCOPE_ATTR = "data-text-scope";

/** The text scope holding keyboard focus, if any. */
export function focusedTextScope(): HTMLElement | null {
  const el = document.activeElement;
  return el instanceof HTMLElement ? el.closest<HTMLElement>(`[${TEXT_SCOPE_ATTR}]`) : null;
}

/** Selects all the text in the focused text scope; false if none is focused. */
export function selectAllInFocusedTextScope(): boolean {
  const scope = focusedTextScope();
  if (!scope) return false;
  window.getSelection()?.selectAllChildren(scope);
  return true;
}
