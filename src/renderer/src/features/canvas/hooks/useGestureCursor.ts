import { useEffect } from "react";

/**
 * Hold one cursor over the whole window while a gesture is under way, so it
 * doesn't change as the mouse leaves the handle and crosses imports, panels
 * or the edge of the canvas. Pass undefined when no gesture is active.
 */
export function useGestureCursor(cursor: string | undefined) {
  useEffect(() => {
    if (!cursor) return;
    const style = document.createElement("style");
    style.dataset.gestureCursor = "";
    style.textContent = `*, *::before, *::after { cursor: ${cursor} !important; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [cursor]);
}
