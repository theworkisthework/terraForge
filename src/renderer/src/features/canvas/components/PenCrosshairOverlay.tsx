import { useMemo, useRef } from "react";
import { Crosshair } from "lucide-react";
import { MM_TO_PX, PAD } from "../constants";
import { penStateFromStatus, type PenState } from "../utils/penState";
import { createBedMeshInterpolator } from "../../../../../types/bedMesh";
import type { MachineConfig } from "../../../../../types";

interface MachineStatusLike {
  raw?: string;
  wpos?: { x: number; y: number; z: number };
  mpos: { x: number; y: number; z: number };
  spindleSpeed?: number;
}

/**
 * Look of the crosshair per commanded pen state. Pen down adds a filled
 * centre dot as well as changing colour, so the two states differ by shape
 * and not by red/green alone. Unknown is neutral, so it never reads as up.
 */
const PEN_STATE_STYLE: Record<PenState, { color: string; glow: string; label: string }> = {
  up: { color: "#22c55e", glow: "#15803d", label: "Pen position: pen raised (commanded)" },
  down: { color: "#ef4444", glow: "#b91c1c", label: "Pen position: pen lowered (commanded)" },
  unknown: { color: "#94a3b8", glow: "#334155", label: "Pen position: pen up/down not known" },
};

interface PenCrosshairOverlayProps {
  connected: boolean;
  machineStatus: MachineStatusLike | null;
  containerW: number;
  vp: { zoom: number; panX: number; panY: number };
  isCenter: boolean;
  isRight: boolean;
  isBottom: boolean;
  bedW: number;
  bedH: number;
  /** The active machine: its pen commands tell up from down, and its bed
   *  mesh (when jobs are generated with it) shifts the pen-down height. */
  machine?: Pick<MachineConfig, "penUpCommand" | "penDownCommand" | "bedMesh" | "bedMeshEnabled">;
}

export function PenCrosshairOverlay({
  connected,
  machineStatus,
  containerW,
  vp,
  isCenter,
  isRight,
  isBottom,
  bedW,
  bedH,
  machine,
}: PenCrosshairOverlayProps) {
  const penWcoRef = useRef({ x: 0, y: 0, z: 0 });
  const bedMesh = machine?.bedMeshEnabled ? machine.bedMesh : undefined;
  const meshOffsetAt = useMemo(() => createBedMeshInterpolator(bedMesh), [bedMesh]);

  if (!connected || !machineStatus || containerW <= 0) return null;

  const wcoMatch = machineStatus.raw?.match(
    /WCO:([-\d.]+),([-\d.]+),([-\d.]+)/,
  );
  if (wcoMatch) {
    penWcoRef.current = {
      x: +wcoMatch[1],
      y: +wcoMatch[2],
      z: +wcoMatch[3],
    };
  }

  const hasWPos =
    /WPos:/.test(machineStatus.raw ?? "") && machineStatus.wpos != null;
  const penX = hasWPos
    ? machineStatus.wpos!.x
    : machineStatus.mpos.x - penWcoRef.current.x;
  const penY = hasWPos
    ? machineStatus.wpos!.y
    : machineStatus.mpos.y - penWcoRef.current.y;

  const svgX = isCenter
    ? PAD + (bedW / 2 + penX) * MM_TO_PX
    : isRight
      ? PAD + (bedW - penX) * MM_TO_PX
      : PAD + penX * MM_TO_PX;
  const svgY = isCenter
    ? PAD + (bedH / 2 - penY) * MM_TO_PX
    : isBottom
      ? PAD + (bedH - penY) * MM_TO_PX
      : PAD + penY * MM_TO_PX;

  const penState = penStateFromStatus(
    {
      penUpCommand: machine?.penUpCommand ?? "",
      penDownCommand: machine?.penDownCommand ?? "",
    },
    machineStatus,
    meshOffsetAt,
  );
  const look = PEN_STATE_STYLE[penState];

  const sx = vp.panX + svgX * vp.zoom;
  const sy = vp.panY + svgY * vp.zoom;

  return (
    <div
      role="img"
      aria-label={look.label}
      data-pen-state={penState}
      style={{
        position: "absolute",
        left: sx,
        top: sy,
        transform: "translate(-50%, -50%)",
        pointerEvents: "none",
        zIndex: 5,
        color: look.color,
        opacity: 0.9,
        filter: `drop-shadow(0 0 3px ${look.glow})`,
        lineHeight: 0,
      }}
    >
      <Crosshair size={24} strokeWidth={1.5} />
      {penState === "down" && (
        <svg
          width={24}
          height={24}
          viewBox="0 0 24 24"
          style={{ position: "absolute", inset: 0 }}
          aria-hidden="true"
        >
          <circle cx={12} cy={12} r={4} fill="currentColor" />
        </svg>
      )}
    </div>
  );
}
