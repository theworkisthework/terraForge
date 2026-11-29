import { Pen, PenLine, ArrowDown, ArrowUp } from "lucide-react";
import { isSolenoidPenType, type PenType } from "../../../../types";
import { Tooltip } from "../Tooltip";
import { Button } from "../ui";
import { ZeroZSplitButton } from "./ZeroZSplitButton";
import type { ZeroZMode } from "../../features/machine/utils/puckZero";

interface PenControlsProps {
  connected: boolean;
  penType: PenType;
  penDown: string;
  penUp: string;
  onMovePen: (action: "up" | "down") => Promise<void>;
  onZeroZ: () => Promise<void>;
  /** Grey out Zero Z while leaving pen up/down usable. */
  zeroZDisabled?: boolean;
  /** Where Zero Z zeroes: paper (Z0) or a puck of known height. */
  zeroZMode?: ZeroZMode;
  /** Usable puck height, or undefined when none is set. */
  puckHeightMM?: number;
  onZeroZModeChange?: (mode: ZeroZMode) => void;
}

/**
 * Pen up / pen down / zero-Z (split button) row.
 * For solenoid pens it sends the configured M-code; for servo/stepper it jogs Z.
 */
export function PenControls({
  connected,
  penType,
  penDown,
  penUp,
  onMovePen,
  onZeroZ,
  zeroZDisabled = false,
  zeroZMode = "paper",
  puckHeightMM,
  onZeroZModeChange = () => {},
}: PenControlsProps) {
  const penDownTitle = isSolenoidPenType(penType)
    ? penDown
      ? `Pen Down: ${penDown}`
      : "No pen-down command configured"
    : "Pen Down: relative Z jog (direction follows machine config invert setting)";

  const penUpTitle = isSolenoidPenType(penType)
    ? penUp
      ? `Pen Up: ${penUp}`
      : "No pen-up command configured"
    : "Pen Up: relative Z jog (direction follows machine config invert setting)";

  return (
    <div className="flex gap-1 justify-center mb-4">
      <Tooltip text={penDownTitle}>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Pen down"
          onClick={() => onMovePen("down")}
          disabled={!connected || (isSolenoidPenType(penType) && !penDown)}
        >
          <PenLine size={15} />
          <ArrowDown size={11} />
        </Button>
      </Tooltip>
      <Tooltip text={penUpTitle}>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Pen up"
          onClick={() => onMovePen("up")}
          disabled={!connected || (isSolenoidPenType(penType) && !penUp)}
        >
          <Pen size={15} />
          <ArrowUp size={11} />
        </Button>
      </Tooltip>
      <ZeroZSplitButton
        mode={zeroZMode}
        puckHeightMM={puckHeightMM}
        disabled={!connected || zeroZDisabled || isSolenoidPenType(penType)}
        disabledReason={
          isSolenoidPenType(penType) ? "Zeroing Z disabled for solenoid." : undefined
        }
        onZero={onZeroZ}
        onModeChange={onZeroZModeChange}
      />
    </div>
  );
}
