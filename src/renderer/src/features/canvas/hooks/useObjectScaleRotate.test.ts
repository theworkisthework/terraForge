import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useObjectScaleRotate } from "./useObjectScaleRotate";
import { useCanvasStore } from "../../../store/canvasStore";
import { createSvgImport } from "../../../../../../tests/helpers/factories";
import { MM_TO_PX } from "../constants";
import type { Vp } from "../types";

const INITIAL_STORE = {
  imports: [],
  selectedImportId: null,
  allImportsSelected: false,
  selectedGroupId: null,
};

beforeEach(() => {
  useCanvasStore.setState(INITIAL_STORE);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeContainer(left = 0, top = 0) {
  const div = document.createElement("div");
  div.getBoundingClientRect = () =>
    ({ left, top, width: 800, height: 600 }) as DOMRect;
  return div;
}

function makeRefs(zoom = 1) {
  const containerRef: { current: HTMLDivElement | null } = {
    current: makeContainer(),
  };
  const vpRef: { current: Vp } = { current: { zoom, panX: 0, panY: 0 } };
  return { containerRef, vpRef };
}

function fakeCircleEvent(
  clientX: number,
  clientY: number,
): React.MouseEvent<SVGCircleElement> {
  return {
    clientX,
    clientY,
    stopPropagation: vi.fn(),
  } as unknown as React.MouseEvent<SVGCircleElement>;
}

describe("useObjectScaleRotate", () => {
  describe("initial state", () => {
    it("scaling and rotating are null on init", () => {
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, vi.fn(), true),
      );
      expect(result.current.scaling).toBeNull();
      expect(result.current.rotating).toBeNull();
    });
  });

  describe("onHandleMouseDown", () => {
    it("sets scaling with correct fields for a ratio-locked import", () => {
      const imp = createSvgImport({
        id: "imp1",
        x: 10,
        y: 20,
        scale: 2,
        svgWidth: 50,
        svgHeight: 40,
      });
      useCanvasStore.setState({ imports: [imp] });
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, vi.fn(), true),
      );
      act(() =>
        result.current.onHandleMouseDown(
          fakeCircleEvent(300, 200),
          "imp1",
          "br",
        ),
      );
      const s = result.current.scaling!;
      expect(s.id).toBe("imp1");
      expect(s.handle).toBe("br");
      expect(s.startScale).toBe(2);
      expect(s.startScaleX).toBe(2);
      expect(s.startScaleY).toBe(2);
      expect(s.ratioLocked).toBe(true); // scaleX is undefined → locked
      expect(s.startW).toBeCloseTo(imp.svgWidth * 2 * MM_TO_PX);
      expect(s.startH).toBeCloseTo(imp.svgHeight * 2 * MM_TO_PX);
    });

    it("sets scaling as ratio-unlocked when scaleX is set", () => {
      const imp = createSvgImport({
        id: "imp1",
        scale: 1,
        scaleX: 2,
        scaleY: 3,
        svgWidth: 50,
        svgHeight: 40,
      });
      useCanvasStore.setState({ imports: [imp] });
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, vi.fn(), true),
      );
      act(() =>
        result.current.onHandleMouseDown(
          fakeCircleEvent(100, 100),
          "imp1",
          "r",
        ),
      );
      expect(result.current.scaling?.ratioLocked).toBe(false);
    });
  });

  describe("updateScaleMove", () => {
    it("does nothing when not scaling", () => {
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, updateImport, true),
      );
      act(() =>
        result.current.updateScaleMove(
          new MouseEvent("mousemove", { clientX: 100, clientY: 100 }),
        ),
      );
      expect(updateImport).not.toHaveBeenCalled();
    });

    it("calls updateImport for locked scale drag on br handle", () => {
      const imp = createSvgImport({
        id: "imp1",
        scale: 1,
        svgWidth: 100,
        svgHeight: 100,
      });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs(1);
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, updateImport, true),
      );
      // Start scale at (100, 100) with br handle — dx=+positive grows br handle
      act(() =>
        result.current.onHandleMouseDown(
          fakeCircleEvent(100, 100),
          "imp1",
          "br",
        ),
      );
      // startW = 100*1*3 = 300px; move dx=30 → delta=30, scale *= (1 + 30/300) = 1.1
      act(() =>
        result.current.updateScaleMove(
          new MouseEvent("mousemove", { clientX: 130, clientY: 100 }),
        ),
      );
      expect(updateImport).toHaveBeenCalledWith("imp1", expect.objectContaining({
        scale: expect.closeTo(1.1, 5),
        scaleX: undefined,
        scaleY: undefined,
      }));
    });

    it("calls updateImport for independent axis scale on r handle", () => {
      const imp = createSvgImport({
        id: "imp1",
        scale: 1,
        scaleX: 1,
        scaleY: 1,
        svgWidth: 100,
        svgHeight: 100,
      });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs(1);
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, updateImport, true),
      );
      act(() =>
        result.current.onHandleMouseDown(
          fakeCircleEvent(100, 100),
          "imp1",
          "r",
        ),
      );
      // r handle: only X axis, dx=30, startW=300, deltaX=+30
      act(() =>
        result.current.updateScaleMove(
          new MouseEvent("mousemove", { clientX: 130, clientY: 100 }),
        ),
      );
      const call = updateImport.mock.calls[0][1] as {
        scaleX?: number;
        scaleY?: number;
      };
      expect(call.scaleX).toBeCloseTo(1.1, 5);
      expect(call.scaleY).toBeUndefined(); // r handle doesn't affect Y
    });

    // At 90° clockwise the local br corner sits at screen bottom-left and
    // the import's own x axis points down the screen, so a locked corner
    // grows as it is pulled down.
    it("grows a 90°-rotated import when its br handle is pulled outward", () => {
      const imp = createSvgImport({ id: "imp1", scale: 1, svgWidth: 100, svgHeight: 100, rotation: 90 });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs(1);
      const { result } = renderHook(() => useObjectScaleRotate(containerRef, vpRef, updateImport, true));
      act(() => result.current.onHandleMouseDown(fakeCircleEvent(100, 100), "imp1", "br"));
      act(() => result.current.updateScaleMove(new MouseEvent("mousemove", { clientX: 100, clientY: 130 })));
      expect(updateImport).toHaveBeenCalledWith("imp1", expect.objectContaining({
        scale: expect.closeTo(1.1, 5),
        scaleX: undefined,
        scaleY: undefined,
      }));
    });

    it("maps a 90°-rotated import's r handle to vertical screen drags", () => {
      const imp = createSvgImport({ id: "imp1", scale: 1, scaleX: 1, scaleY: 1, svgWidth: 100, svgHeight: 100, rotation: 90 });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs(1);
      const { result } = renderHook(() => useObjectScaleRotate(containerRef, vpRef, updateImport, true));
      act(() => result.current.onHandleMouseDown(fakeCircleEvent(100, 100), "imp1", "r"));
      // Local +x points screen-down at 90°.
      act(() => result.current.updateScaleMove(new MouseEvent("mousemove", { clientX: 100, clientY: 130 })));
      const call = updateImport.mock.calls[0][1] as { scaleX?: number; scaleY?: number };
      expect(call.scaleX).toBeCloseTo(1.1, 5);
      expect(call.scaleY).toBeUndefined();
    });

    it("grows a 180°-rotated import when its br handle is pulled up-left", () => {
      const imp = createSvgImport({ id: "imp1", scale: 1, svgWidth: 100, svgHeight: 100, rotation: 180 });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs(1);
      const { result } = renderHook(() => useObjectScaleRotate(containerRef, vpRef, updateImport, true));
      act(() => result.current.onHandleMouseDown(fakeCircleEvent(100, 100), "imp1", "br"));
      act(() => result.current.updateScaleMove(new MouseEvent("mousemove", { clientX: 70, clientY: 70 })));
      expect(updateImport.mock.calls[0][1].scale).toBeCloseTo(1.1, 5);
    });
  });

  describe("anchoring the opposite side", () => {
    // 100×100 mm at scale 1 is 300×300 canvas px; a 30 px pull is 10%.
    function drag(
      handle: "tl" | "t" | "tr" | "r" | "br" | "b" | "bl" | "l",
      to: [number, number],
      extra: Partial<Parameters<typeof createSvgImport>[0]> = {},
      isBottom = true,
    ) {
      const imp = createSvgImport({ id: "imp1", x: 50, y: 50, scale: 1, svgWidth: 100, svgHeight: 100, ...extra });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs(1);
      const { result } = renderHook(() => useObjectScaleRotate(containerRef, vpRef, updateImport, isBottom));
      act(() => result.current.onHandleMouseDown(fakeCircleEvent(100, 100), "imp1", handle));
      act(() => result.current.updateScaleMove(new MouseEvent("mousemove", { clientX: to[0], clientY: to[1] })));
      return updateImport.mock.calls[0][1] as { x: number; y: number };
    }

    it("keeps the bottom-left corner when the tr handle is dragged", () => {
      const p = drag("tr", [130, 100]);
      expect(p.x).toBeCloseTo(50);
      expect(p.y).toBeCloseTo(50);
    });

    it("keeps the top-right corner when the bl handle is dragged", () => {
      // Grows 10 mm: the left edge moves left and the bottom edge moves down.
      const p = drag("bl", [70, 100]);
      expect(p.x).toBeCloseTo(40);
      expect(p.y).toBeCloseTo(40);
    });

    it("keeps the right edge when the l handle is dragged", () => {
      const p = drag("l", [70, 100], { scaleX: 1, scaleY: 1 });
      expect(p.x).toBeCloseTo(40);
      expect(p.y).toBeCloseTo(50);
    });

    it("keeps the top edge when the b handle is dragged on a top-origin bed", () => {
      // Top origin: the canvas draws the top edge at bed y + height, so
      // holding it while the height grows 10 mm takes 10 mm off y.
      const p = drag("b", [100, 130], { scaleX: 1, scaleY: 1 }, false);
      expect(p.x).toBeCloseTo(50);
      expect(p.y).toBeCloseTo(40);
    });

    it("keeps the far corner on screen for a 90°-rotated import", () => {
      // At 90° the local tl corner is screen top-right and local -x points
      // up. Pulling it up 30 px grows the import 10% (300 → 330 px). The far
      // (local br) corner, at screen bottom-left, holds, so the centre moves
      // 15 px right and 15 px up. The unrotated box grows 15 px each side of
      // that centre, so its left stays put and its bottom stays put: x and y
      // are unchanged even though the import grew.
      const p = drag("tl", [100, 70], { rotation: 90 });
      expect(p.x).toBeCloseTo(50);
      expect(p.y).toBeCloseTo(50);
    });
  });

  describe("endScale / endRotate", () => {
    it("endScale clears scaling", () => {
      const imp = createSvgImport({ id: "i1" });
      useCanvasStore.setState({ imports: [imp] });
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, vi.fn(), true),
      );
      act(() =>
        result.current.onHandleMouseDown(fakeCircleEvent(0, 0), "i1", "tl"),
      );
      expect(result.current.scaling).not.toBeNull();
      act(() => result.current.endScale());
      expect(result.current.scaling).toBeNull();
    });

    it("endRotate clears rotating", () => {
      const imp = createSvgImport({ id: "i1", rotation: 0 });
      useCanvasStore.setState({ imports: [imp] });
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, vi.fn(), true),
      );
      act(() =>
        result.current.onRotateHandleMouseDown(
          fakeCircleEvent(10, 10),
          "i1",
          100,
          100,
        ),
      );
      expect(result.current.rotating).not.toBeNull();
      act(() => result.current.endRotate());
      expect(result.current.rotating).toBeNull();
    });
  });

  describe("onRotateHandleMouseDown", () => {
    it("sets rotating with correct startAngle", () => {
      const imp = createSvgImport({ id: "i1", rotation: 45 });
      useCanvasStore.setState({ imports: [imp] });
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, vi.fn(), true),
      );
      // Centre of object at (100, 100) in SVG space; mouse at (110, 100) → angle = 0
      act(() =>
        result.current.onRotateHandleMouseDown(
          fakeCircleEvent(110, 100), // clientX=110, clientY=100; vp.panX=0, zoom=1
          "i1",
          100,
          100,
        ),
      );
      const r = result.current.rotating!;
      expect(r.id).toBe("i1");
      expect(r.cx).toBe(100);
      expect(r.cy).toBe(100);
      expect(r.startRotation).toBe(45);
      expect(r.startAngle).toBeCloseTo(0); // atan2(0, 10) = 0
    });
  });

  describe("updateRotateMove", () => {
    it("calls updateImport with rotation delta", () => {
      const imp = createSvgImport({ id: "i1", rotation: 0 });
      useCanvasStore.setState({ imports: [imp] });
      const updateImport = vi.fn();
      const { containerRef, vpRef } = makeRefs();
      const { result } = renderHook(() =>
        useObjectScaleRotate(containerRef, vpRef, updateImport, true),
      );
      // Mouse at (110, 100) → startAngle = 0 (pointing east of centre at 100,100)
      act(() =>
        result.current.onRotateHandleMouseDown(
          fakeCircleEvent(110, 100),
          "i1",
          100,
          100,
        ),
      );
      // Move mouse to (100, 110) → angle = π/2 (pointing south), delta = 90°
      act(() =>
        result.current.updateRotateMove(
          new MouseEvent("mousemove", { clientX: 100, clientY: 110 }),
        ),
      );
      expect(updateImport).toHaveBeenCalledWith("i1", {
        rotation: expect.closeTo(90, 3),
      });
    });
  });
});
