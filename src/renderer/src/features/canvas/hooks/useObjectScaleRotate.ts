/**
 * useObjectScaleRotate — single-object scale and rotate gesture state machines.
 *
 * Owns:
 *   - scaling: active scale-handle gesture state (null when idle)
 *   - rotating: active rotate-handle gesture state (null when idle)
 *   - onHandleMouseDown: start a scale gesture
 *   - onRotateHandleMouseDown: start a rotate gesture
 *   - updateScaleMove: update scale on each mousemove
 *   - updateRotateMove: update rotation on each mousemove
 *   - endScale: finish the scale gesture
 *   - endRotate: finish the rotate gesture
 */
import { useState, useCallback, type RefObject } from "react";
import { MM_TO_PX } from "../constants";
import type { HandlePos, ScalingState, RotatingState, Vp } from "../types";
import type { SvgImport } from "../../../../../types";
import { useCanvasStore } from "../../../store/canvasStore";
import { canvasPoint, HANDLE_DIRECTIONS } from "../utils/handleGeometry";

/**
 * The scale a handle drag of (dx, dy) canvas pixels gives. The drag is read
 * in the import's own unrotated frame, so a handle grows the import when
 * pulled outward whatever way the import is turned. With the ratio
 * locked, one uniform scale follows the handle's horizontal pull (its
 * vertical one for the top and bottom edges); unlocked, each axis the handle
 * moves scales on its own. Never below 0.001.
 */
export function scalePatch(
  scaling: ScalingState,
  screenDx: number,
  screenDy: number,
): { scale?: number; scaleX?: number; scaleY?: number } {
  const dir = HANDLE_DIRECTIONS[scaling.handle];
  // Undo the import's rotation (clockwise on screen) to get the drag along
  // its own axes.
  const rad = (scaling.startRotation * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const dx = screenDx * cosA + screenDy * sinA;
  const dy = -screenDx * sinA + screenDy * cosA;
  if (scaling.ratioLocked) {
    const delta = dir.x !== 0 ? dir.x * dx : dir.y * dy;
    const dimPx = dir.x === 0 ? scaling.startH : scaling.startW;
    return {
      scale: Math.max(0.001, scaling.startScale * (1 + delta / dimPx)),
      scaleX: undefined,
      scaleY: undefined,
    };
  }
  const patch: { scaleX?: number; scaleY?: number } = {};
  if (dir.x !== 0) patch.scaleX = Math.max(0.001, scaling.startScaleX * (1 + (dir.x * dx) / scaling.startW));
  if (dir.y !== 0) patch.scaleY = Math.max(0.001, scaling.startScaleY * (1 + (dir.y * dy) / scaling.startH));
  return patch;
}

/**
 * Where the import must move to so the side opposite the dragged handle stays
 * put on screen: the far corner for a corner handle, the far edge for an edge
 * handle (whose own axis stays centred). Works in the import's own frame and
 * turns the shift back onto the screen, since the import rotates about its
 * centre. `isBottom` is whether bed y grows up the screen.
 */
export function anchoredPosition(
  scaling: ScalingState,
  newScaleX: number,
  newScaleY: number,
  isBottom: boolean,
): { x: number; y: number } {
  const dir = HANDLE_DIRECTIONS[scaling.handle];
  const dW = scaling.startW * (newScaleX / scaling.startScaleX - 1);
  const dH = scaling.startH * (newScaleY / scaling.startScaleY - 1);
  // The centre moves half the growth toward the handle, in local axes.
  const a = (dir.x * dW) / 2;
  const b = (dir.y * dH) / 2;
  const rad = (scaling.startRotation * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const dCx = a * cosA - b * sinA;
  const dCy = a * sinA + b * cosA;
  // Canvas top-left shift, then back to bed mm (see ImportLayer's left/top).
  const dLeft = dCx - dW / 2;
  const dTop = dCy - dH / 2;
  const dHmm = dH / MM_TO_PX;
  return {
    x: scaling.startObjX + dLeft / MM_TO_PX,
    y: scaling.startObjY + (isBottom ? -dTop / MM_TO_PX - dHmm : dTop / MM_TO_PX - dHmm),
  };
}

export function useObjectScaleRotate(
  containerRef: RefObject<HTMLDivElement | null>,
  vpRef: RefObject<Vp>,
  updateImport: (id: string, patch: Partial<SvgImport>) => void,
  isBottom: boolean,
) {
  const [scaling, setScaling] = useState<ScalingState | null>(null);
  const [rotating, setRotating] = useState<RotatingState | null>(null);

  const isNonPrimaryButton = (button: number | undefined) =>
    button !== undefined && button !== 0;

  const onHandleMouseDown = useCallback(
    (e: React.MouseEvent<SVGCircleElement>, id: string, handle: HandlePos) => {
      if (isNonPrimaryButton(e.button)) return;
      e.stopPropagation();
      useCanvasStore.getState().snapshotForGesture();
      const imp = useCanvasStore.getState().imports.find((i) => i.id === id);
      if (!imp) return;
      const sX = imp.scaleX ?? imp.scale;
      const sY = imp.scaleY ?? imp.scale;
      setScaling({
        id,
        handle,
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startScale: imp.scale,
        startScaleX: sX,
        startScaleY: sY,
        ratioLocked: imp.scaleX === undefined,
        startObjX: imp.x,
        startObjY: imp.y,
        startW: imp.svgWidth * sX * MM_TO_PX,
        startH: imp.svgHeight * sY * MM_TO_PX,
        startRotation: imp.rotation ?? 0,
      });
    },
    [],
  );

  const onRotateHandleMouseDown = useCallback(
    (
      e: React.MouseEvent<SVGCircleElement>,
      id: string,
      cxSvg: number,
      cySvg: number,
    ) => {
      if (isNonPrimaryButton(e.button)) return;
      e.stopPropagation();
      useCanvasStore.getState().snapshotForGesture();
      const imp = useCanvasStore.getState().imports.find((i) => i.id === id);
      if (!imp) return;
      const pt = canvasPoint(containerRef.current, vpRef.current, e);
      if (!pt) return;
      const { x: mx, y: my } = pt;
      setRotating({
        id,
        cx: cxSvg,
        cy: cySvg,
        startAngle: Math.atan2(my - cySvg, mx - cxSvg),
        startRotation: imp.rotation,
      });
    },
    [containerRef, vpRef],
  );

  const updateScaleMove = useCallback(
    (e: MouseEvent) => {
      if (!scaling) return;
      const zoom = vpRef.current.zoom;
      const dx = (e.clientX - scaling.startMouseX) / zoom;
      const dy = (e.clientY - scaling.startMouseY) / zoom;
      const patch = scalePatch(scaling, dx, dy);
      const sX = patch.scale ?? patch.scaleX ?? scaling.startScaleX;
      const sY = patch.scale ?? patch.scaleY ?? scaling.startScaleY;
      updateImport(scaling.id, { ...patch, ...anchoredPosition(scaling, sX, sY, isBottom) });
    },
    [scaling, vpRef, updateImport, isBottom],
  );

  const updateRotateMove = useCallback(
    (e: MouseEvent) => {
      if (!rotating) return;
      const pt = canvasPoint(containerRef.current, vpRef.current, e);
      if (!pt) return;
      const { x: mx, y: my } = pt;
      const angle = Math.atan2(my - rotating.cy, mx - rotating.cx);
      const delta = (angle - rotating.startAngle) * (180 / Math.PI);
      updateImport(rotating.id, { rotation: rotating.startRotation + delta });
    },
    [rotating, containerRef, vpRef, updateImport],
  );

  const endScale = useCallback(() => {
    setScaling(null);
  }, []);

  const endRotate = useCallback(() => {
    setRotating(null);
  }, []);

  return {
    scaling,
    rotating,
    onHandleMouseDown,
    onRotateHandleMouseDown,
    updateScaleMove,
    updateRotateMove,
    endScale,
    endRotate,
  };
}
