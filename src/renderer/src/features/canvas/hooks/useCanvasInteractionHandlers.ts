import { useCallback, type MutableRefObject } from "react";
import { useGestureCursor } from "./useGestureCursor";
import { useThemeStore } from "../../../store/themeStore";
import { ZOOM_STEP, rotateCursor } from "../constants";
import type { GroupScalingState, ScalingState } from "../types";
import { resizeCursor } from "../utils/handleGeometry";

interface UseCanvasInteractionHandlersOptions {
  startPan: (clientX: number, clientY: number) => void;
  spaceRef: MutableRefObject<boolean>;
  zoomBy: (factor: number, clientX?: number, clientY?: number) => void;
  fitToView: () => void;
  spaceDown: boolean;
  isPanning: boolean;
  rotating: unknown;
  groupRotating: unknown;
  scaling: ScalingState | null;
  groupScaling: GroupScalingState | null;
}

export function useCanvasInteractionHandlers({
  startPan,
  spaceRef,
  zoomBy,
  fitToView,
  spaceDown,
  isPanning,
  rotating,
  groupRotating,
  scaling,
  groupScaling,
}: UseCanvasInteractionHandlersOptions) {
  const theme = useThemeStore((s) => s.theme);
  const onContainerMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const isPanButton = e.button === 1 || e.button === 2;
      if (isPanButton || (e.button === 0 && spaceRef.current)) {
        e.preventDefault();
        startPan(e.clientX, e.clientY);
      }
    },
    [startPan, spaceRef],
  );

  const onContextMenu = useCallback(
    (e: React.MouseEvent) => e.preventDefault(),
    [],
  );

  const onZoomIn = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      zoomBy(ZOOM_STEP);
    },
    [zoomBy],
  );

  const onZoomOut = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      zoomBy(1 / ZOOM_STEP);
    },
    [zoomBy],
  );

  const onFit = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      fitToView();
    },
    [fitToView],
  );

  // A pan, rotate or resize holds its cursor over the whole window until the
  // mouse is released; otherwise space shows the pan hand on the canvas. A
  // group resizes against its upright box (#199), so its cursor is unturned.
  const gestureCursor = isPanning
    ? "grabbing"
    : rotating || groupRotating
      ? rotateCursor(theme)
      : scaling
        ? resizeCursor(scaling.handle, scaling.startRotation)
        : groupScaling
          ? resizeCursor(groupScaling.handle, 0)
          : undefined;
  useGestureCursor(gestureCursor);
  const cursor = gestureCursor ?? (spaceDown ? "grab" : undefined);

  return {
    onContainerMouseDown,
    onContextMenu,
    onZoomIn,
    onZoomOut,
    onFit,
    cursor,
  };
}
