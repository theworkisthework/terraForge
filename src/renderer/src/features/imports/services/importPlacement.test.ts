import { describe, expect, it } from "vitest";
import { initialImportPosition } from "./importPlacement";
import { transformPt } from "../../../../../workers/gcodeEngine/stages/geometryFlattening";
import { normalizeTopDownAnchorObject } from "../../../../../workers/generation/collect";
import { svgToMm } from "../../canvas/utils/coordinates";
import { MM_TO_PX, PAD } from "../../canvas/constants";
import { createMachineConfig } from "../../../../../../tests/helpers/factories";
import type { VectorObject } from "../../../../../types";

const W = 40;
const H = 20;
const machine = (origin: string) => createMachineConfig({ origin: origin as never, bedWidth: 300, bedHeight: 200 });

describe("initialImportPosition", () => {
  it.each([
    ["bottom-left", 0, 0],
    ["bottom-right", 300 - W, 0],
    ["top-left", 0, -H],
    ["top-right", 300 - W, -H],
    ["center", (300 - W) / 2, 100 - 1.5 * H],
  ])("places a %s import at (%d, %d)", (origin, x, y) => {
    expect(initialImportPosition(W, H, machine(origin))).toEqual({ x, y });
  });

  it("falls back to bottom-left on a 220 mm bed without a machine", () => {
    expect(initialImportPosition(W, H, undefined)).toEqual({ x: 0, y: 0 });
  });

  it("centres a centre-origin import on the bed as the canvas draws it", () => {
    const { x, y } = initialImportPosition(W, H, machine("center"));
    // ImportLayer: left = PAD + x·MM_TO_PX; top = getBedY(y + H), and a
    // centre origin uses the top-down getBedY (PAD + mm·MM_TO_PX).
    const left = PAD + x * MM_TO_PX;
    const top = PAD + (y + H) * MM_TO_PX;
    const toMm = (px: number, axis: "x" | "y") => svgToMm(px, axis, "center", 300, 200);
    expect(toMm(left, "x")).toBeCloseTo(-W / 2, 9);
    expect(toMm(left + W * MM_TO_PX, "x")).toBeCloseTo(W / 2, 9);
    expect(toMm(top, "y")).toBeCloseTo(H / 2, 9);
    expect(toMm(top + H * MM_TO_PX, "y")).toBeCloseTo(-H / 2, 9);
  });

  it("plots a centre-origin import centred on the machine origin", () => {
    const config = machine("center");
    const { x, y } = initialImportPosition(W, H, config);
    const raw = { x, y, scale: 1, rotation: 0, originalWidth: W, originalHeight: H } as VectorObject;
    const obj = normalizeTopDownAnchorObject(raw, config) ?? raw;
    const centre = transformPt(obj, config, W / 2, H / 2);
    const topLeft = transformPt(obj, config, 0, 0);
    expect(centre.x).toBeCloseTo(0, 9);
    expect(centre.y).toBeCloseTo(0, 9);
    expect(topLeft.x).toBeCloseTo(-W / 2, 9);
    expect(topLeft.y).toBeCloseTo(H / 2, 9);
  });

  it("keeps corner-origin imports flush on the bed when plotted", () => {
    for (const origin of ["bottom-left", "bottom-right", "top-left", "top-right"]) {
      const config = machine(origin);
      const { x, y } = initialImportPosition(W, H, config);
      const raw = { x, y, scale: 1, rotation: 0, originalWidth: W, originalHeight: H } as VectorObject;
      const obj = normalizeTopDownAnchorObject(raw, config) ?? raw;
      for (const [sx, sy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
        const p = transformPt(obj, config, sx, sy);
        expect(p.x).toBeGreaterThanOrEqual(-1e-9);
        expect(p.x).toBeLessThanOrEqual(300 + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(-1e-9);
        expect(p.y).toBeLessThanOrEqual(200 + 1e-9);
      }
    }
  });

  // A new import lands on the paper: flush in the page's near corner, or
  // centred on the page, wherever the page offset puts it.
  it.each(["bottom-left", "bottom-right", "top-left", "top-right", "center"])(
    "places a %s import on the offset page when plotted",
    (origin) => {
      const pageOffset = { x: 30, y: 15 };
      const config = createMachineConfig({ origin: origin as never, bedWidth: 300, bedHeight: 200, pageOffset });
      const { x, y } = initialImportPosition(W, H, config);
      const raw = { x, y, scale: 1, rotation: 0, originalWidth: W, originalHeight: H } as VectorObject;
      const obj = normalizeTopDownAnchorObject(raw, config) ?? raw;
      const corners = [[0, 0], [W, 0], [0, H], [W, H]].map(([sx, sy]) => transformPt(obj, config, sx, sy));
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      if (origin === "center") {
        expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(pageOffset.x, 9);
        expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(pageOffset.y, 9);
      } else {
        expect(Math.min(...xs)).toBeCloseTo(pageOffset.x, 9);
        expect(Math.min(...ys)).toBeCloseTo(pageOffset.y, 9);
      }
    },
  );
});

