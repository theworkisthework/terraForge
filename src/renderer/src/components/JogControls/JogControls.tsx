import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { isSolenoidPenType, type OriginType } from "../../../../types";
import { useMachineStore } from "../../store/machineStore";
import { Button } from "../ui";
import { DEFAULT_JOG_STEP_INDEX, JOG_STEPS, StepSelector } from "./StepSelector";
import { useDisplayUnit } from "../../hooks/useDisplayUnit";
import { unitLabel, unitToMm } from "../../utils/units";
import { JogPad } from "./JogPad";
import { PenControls } from "./PenControls";
import { JogSpeedInput } from "./JogSpeedInput";
import { PositioningSection } from "./PositioningSection";
import {
  loadZeroZMode,
  saveZeroZMode,
  usablePuckHeight,
  zeroZCommand,
  type ZeroZMode,
} from "../../features/machine/utils/puckZero";

function usesTopOrigin(origin?: OriginType): boolean {
  return origin === "top-left" || origin === "top-right";
}

function usesRightOrigin(origin?: OriginType): boolean {
  return origin === "bottom-right" || origin === "top-right";
}

interface Props {
  onClose?: () => void;
  /** Called after Set Zero has been sent (e.g. so a wizard can move on). */
  onSetZero?: () => void;
  /** Hide Run Homing — for flows where the machine has no end stops. */
  showHoming?: boolean;
  /**
   * Only Z can move: XY, zeroing and homing are greyed out, and the pen
   * buttons always jog Z by the step (e.g. bed mesh probing).
   */
  zOnly?: boolean;
}

export function JogControls({ onClose, onSetZero, showHoming = true, zOnly = false }: Props) {
  const unit = useDisplayUnit();
  const [stepIndex, setStepIndex] = useState(DEFAULT_JOG_STEP_INDEX);
  const stepInUnit = JOG_STEPS[unit][stepIndex];
  // Moves are always sent in mm (G21), whatever the display unit.
  const step = unitToMm(stepInUnit, unit);
  const activeConfig = useMachineStore((s) => s.activeConfig());
  const connected = useMachineStore((s) => s.connected);
  const [feedrate, setFeedrate] = useState<number>(
    () => activeConfig?.jogSpeed ?? 3000,
  );

  const [storedZeroZMode, setStoredZeroZMode] = useState<ZeroZMode>(() =>
    loadZeroZMode(activeConfig?.id),
  );

  // Sync jog speed and Zero Z mode when the active machine profile changes
  useEffect(() => {
    setFeedrate(activeConfig?.jogSpeed ?? 3000);
    setStoredZeroZMode(loadZeroZMode(activeConfig?.id));
  }, [activeConfig?.id]);

  const penUp = activeConfig?.penUpCommand ?? "";
  const penDown = activeConfig?.penDownCommand ?? "";
  const penType = activeConfig?.penType ?? "solenoid-hardware";
  const invertZJogControls = !!activeConfig?.invertZJogControls;
  const origin = activeConfig?.origin;
  const invertXJogControls = usesRightOrigin(origin);
  const invertYJogControls = usesTopOrigin(activeConfig?.origin);
  const puckHeightMM = usablePuckHeight(activeConfig?.puckHeightMM);
  // Puck mode falls back to paper while no puck height is set.
  const zeroZMode: ZeroZMode = puckHeightMM === undefined ? "paper" : storedZeroZMode;

  const changeZeroZMode = (mode: ZeroZMode) => {
    setStoredZeroZMode(mode);
    saveZeroZMode(activeConfig?.id, mode);
  };

  const movePen = async (action: "up" | "down") => {
    if (isSolenoidPenType(penType) && !zOnly) {
      const cmd = action === "down" ? penDown : penUp;
      if (cmd) await window.terraForge.fluidnc.sendCommand(cmd);
      return;
    }

    const standardDir: 1 | -1 = action === "down" ? -1 : 1;
    const dir = invertZJogControls ? (-standardDir as 1 | -1) : standardDir;
    const dist = (step * dir).toFixed(3);
    await window.terraForge.fluidnc.sendCommand(
      `$J=G91 G21 Z${dist} F${feedrate}`,
    );
  };

  const jog = async (axis: string, dir: 1 | -1) => {
    const dist = (step * dir).toFixed(3);
    const cmd = `$J=G91 G21 ${axis}${dist} F${feedrate}`;
    await window.terraForge.fluidnc.sendCommand(cmd);
  };

  const goToOrigin = async () => {
    await window.terraForge.fluidnc.sendCommand("G0 X0 Y0");
  };

  const zeroZ = async () => {
    await window.terraForge.fluidnc.sendCommand(
      zeroZCommand(zeroZMode, puckHeightMM, {
        penUpCommand: penUp,
        penDownCommand: penDown,
        invertZJogControls,
      }),
    );
  };

  const home = async () => {
    await window.terraForge.fluidnc.sendCommand("$H");
  };

  const setZero = async () => {
    await window.terraForge.fluidnc.sendCommand("G10 L20 P1 X0 Y0");
    onSetZero?.();
  };

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-content-muted">
          Jog Controls
        </span>
        {onClose && (
          <Button variant="ghost" size="xs" onClick={onClose} aria-label="Close jog controls" title="Close jog controls">
            <X size={12} strokeWidth={2.25} />
          </Button>
        )}
      </div>

      <StepSelector unit={unit} index={stepIndex} onChange={setStepIndex} />

      <JogPad
        stepLabel={`${stepInUnit} ${unitLabel(unit)}`}
        connected={connected && !zOnly}
        jog={jog}
        goToOrigin={goToOrigin}
        invertXJogControls={invertXJogControls}
        invertYJogControls={invertYJogControls}
      />

      <PenControls
        connected={connected}
        zeroZDisabled={zOnly}
        penType={zOnly ? "stepper" : penType}
        penDown={penDown}
        penUp={penUp}
        onMovePen={movePen}
        onZeroZ={zeroZ}
        zeroZMode={zeroZMode}
        puckHeightMM={puckHeightMM}
        onZeroZModeChange={changeZeroZMode}
      />

      <JogSpeedInput feedrate={feedrate} onChange={setFeedrate} />

      <PositioningSection
        connected={connected && !zOnly}
        onHome={showHoming ? home : undefined}
        onSetZero={setZero}
      />
    </div>
  );
}
