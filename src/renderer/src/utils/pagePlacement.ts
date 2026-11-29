/**
 * Where the page template sits on the bed. The canvas outline, the paper
 * fill and the page-alignment targets all use this, and it must describe
 * the same region as the G-code page clip (`resolvePageClipRect`): the page
 * sits in the machine origin's corner, or is centred on the bed when the
 * origin is the centre.
 */

export interface BedFrame {
  isCenter: boolean;
  isRight: boolean;
  isBottom: boolean;
  bedW: number;
  bedH: number;
}

export type BedOrigin = "bottom-left" | "top-left" | "bottom-right" | "top-right" | "center";

export function bedFrameFor(origin: BedOrigin, bedW: number, bedH: number): BedFrame {
  return {
    isCenter: origin === "center",
    isRight: origin === "bottom-right" || origin === "top-right",
    isBottom: origin === "bottom-left" || origin === "bottom-right",
    bedW,
    bedH,
  };
}

/**
 * The page's near corner in the frame imports are stored in: `x` from the
 * bed's left edge, `y` up from the bed's bottom for `bottom-*` origins and
 * down from the bed's top for `top-*` and centre origins.
 */
export function pageOffsetMM(
  { isCenter, isRight, bedW, bedH }: BedFrame,
  pageW: number,
  pageH: number,
): { x: number; y: number } {
  if (isCenter) return { x: (bedW - pageW) / 2, y: (bedH - pageH) / 2 };
  return { x: isRight ? bedW - pageW : 0, y: 0 };
}

/**
 * The page's top-left corner in mm from the bed's top-left, for drawing.
 */
export function pageTopLeftMM(
  frame: BedFrame,
  pageW: number,
  pageH: number,
): { x: number; y: number } {
  const { x, y } = pageOffsetMM(frame, pageW, pageH);
  return { x, y: frame.isBottom ? frame.bedH - pageH - y : y };
}
