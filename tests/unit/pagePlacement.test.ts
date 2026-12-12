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

  // With a page offset the page moves along the machine's axes, and the
  // canvas must move it the same way as the clip, whichever way each
  // origin's axes run on screen.
  it.each(ORIGINS)("canvas page matches the G-code page clip with a page offset (%s)", (origin) => {
    const bedW = 400;
    const bedH = 300;
    const pageOffset = { x: 37, y: 12.5 };
    const rect = pageRectPx(
      { sizeId: "a5", landscape: false },
      pageSizes,
      bedFrameFor(origin, bedW, bedH, pageOffset),
    )!;

    const xs = [rect.x, rect.x + rect.w].map((px) => svgToMm(px, "x", origin, bedW, bedH));
    const ys = [rect.y, rect.y + rect.h].map((px) => svgToMm(px, "y", origin, bedW, bedH));

    const clip = resolvePageClipRect(
      { origin, bedWidth: bedW, bedHeight: bedH, pageOffset } as MachineConfig,
      { widthMM: 148, heightMM: 210, marginMM: 0 },
    );

    expect(Math.min(...xs)).toBeCloseTo(clip.xMin);
    expect(Math.max(...xs)).toBeCloseTo(clip.xMax);
    expect(Math.min(...ys)).toBeCloseTo(clip.yMin);
    expect(Math.max(...ys)).toBeCloseTo(clip.yMax);
  });

  it("puts the page's near corner at the offset for corner origins, its centre for a centre origin", () => {
    const pageOffset = { x: 37, y: 12.5 };
    const pageClip = { widthMM: 148, heightMM: 210, marginMM: 10 };
    expect(
      resolvePageClipRect({ origin: "bottom-left", pageOffset } as MachineConfig, pageClip),
    ).toEqual({ xMin: 47, xMax: 175, yMin: 22.5, yMax: 212.5 });
    expect(
      resolvePageClipRect({ origin: "center", pageOffset } as MachineConfig, pageClip),
    ).toEqual({ xMin: 37 - 74 + 10, xMax: 37 + 74 - 10, yMin: 12.5 - 105 + 10, yMax: 12.5 + 105 - 10 });
  });

  it("ignores an offset that isn't a number", () => {
    const pageClip = { widthMM: 100, heightMM: 50, marginMM: 0 };
    const pageOffset = { x: Number.NaN, y: 5 };
    expect(
      resolvePageClipRect({ origin: "bottom-left", pageOffset } as MachineConfig, pageClip),
    ).toEqual({ xMin: 0, xMax: 100, yMin: 5, yMax: 55 });
  });
});
