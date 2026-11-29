import { describe, expect, it } from "vitest";
import { pageRectPx } from "../../src/renderer/src/features/canvas/components/PageTemplateOverlay";
import { svgToMm } from "../../src/renderer/src/features/canvas/utils/coordinates";
import { bedFrameFor, type BedOrigin } from "../../src/renderer/src/utils/pagePlacement";
import { resolvePageClipRect } from "../../src/workers/gcodeEngine/stages/clipping";
import type { MachineConfig } from "../../src/types";

const ORIGINS: BedOrigin[] = ["bottom-left", "bottom-right", "top-left", "top-right", "center"];
const pageSizes = [{ id: "a5", name: "A5", widthMM: 148, heightMM: 210 }];

describe("page template placement", () => {
  // The canvas outline and the G-code page clip must cover the same region,
  // or artwork drawn inside the page on screen is clipped away when plotted.
  it.each(ORIGINS)("canvas page matches the G-code page clip (%s)", (origin) => {
    const bedW = 400;
    const bedH = 300;
    const rect = pageRectPx({ sizeId: "a5", landscape: false }, pageSizes, bedFrameFor(origin, bedW, bedH))!;

    const xs = [rect.x, rect.x + rect.w].map((px) => svgToMm(px, "x", origin, bedW, bedH));
    const ys = [rect.y, rect.y + rect.h].map((px) => svgToMm(px, "y", origin, bedW, bedH));

    const clip = resolvePageClipRect({ origin, bedWidth: bedW, bedHeight: bedH } as MachineConfig, {
      widthMM: 148,
      heightMM: 210,
      marginMM: 0,
    });

    expect(Math.min(...xs)).toBeCloseTo(clip.xMin);
    expect(Math.max(...xs)).toBeCloseTo(clip.xMax);
    expect(Math.min(...ys)).toBeCloseTo(clip.yMin);
    expect(Math.max(...ys)).toBeCloseTo(clip.yMax);
  });
});
