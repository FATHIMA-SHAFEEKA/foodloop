import type { FocusEvent } from "react";

export function getFocusScrollDelta(
  top: number,
  bottom: number,
  rect: Pick<DOMRect, "top" | "bottom" | "height">,
): number {
  if (rect.height <= 0 || bottom <= top) return 0;
  if (rect.top < top || rect.height > bottom - top) return rect.top - top;
  if (rect.bottom > bottom) return rect.bottom - bottom;
  return 0;
}

// Native focus scrolling may leave a control behind sticky/fixed chrome when
// it is already inside the viewport. Correct only the obstructed cases.
export function keepWorkspaceFocusVisible(event: FocusEvent<HTMLElement>) {
  const target = event.target;
  const main = event.currentTarget;

  if (!(target instanceof HTMLElement) || target === main || target.closest("dialog[open]")) {
    return;
  }

  if (typeof window.requestAnimationFrame !== "function") return;

  window.requestAnimationFrame(() => {
    if (document.activeElement !== target || !main.contains(target)) return;

    const shell = main.closest(".workspace-shell");
    const header = shell?.querySelector<HTMLElement>(".workspace-header");
    const navigation = shell?.querySelector<HTMLElement>(".workspace-mobile-nav");
    const top = (header?.getBoundingClientRect().bottom ?? 0) + 8;
    const bottom = (navigation?.getClientRects().length
      ? navigation.getBoundingClientRect().top
      : window.innerHeight) - 8;
    const rect = target.getBoundingClientRect();

    const delta = getFocusScrollDelta(top, bottom, rect);
    if (delta !== 0) window.scrollBy({ top: delta, behavior: "auto" });
  });
}
