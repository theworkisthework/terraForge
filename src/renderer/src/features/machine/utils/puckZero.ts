import { formatLength, type LengthUnit } from "../../../utils/units";
import { parsePenCommand } from "../../canvas/utils/penState";

/**
 * Which surface Zero Z treats as the pen's current position: the paper
 * (Z0) or a puck of known height. Remembered per machine on this computer.
 *
 * Kept out of MachineConfig on purpose: the Machine Config dialog saves its
 * whole form, which would overwrite a mode picked from the jog panel it
 * embeds (the bed mesh wizard) while the dialog is open.
 */
export type ZeroZMode = "paper" | "puck";

const keyFor = (machineId: string) => `terraForge.zeroZMode.${machineId}`;

export function loadZeroZMode(machineId: string | undefined): ZeroZMode {
  if (!machineId) return "paper";
  try {
    return localStorage.getItem(keyFor(machineId)) === "puck" ? "puck" : "paper";
  } catch {
    return "paper";
  }
}

export function saveZeroZMode(machineId: string | undefined, mode: ZeroZMode): void {
  if (!machineId) return;
  try {
    localStorage.setItem(keyFor(machineId), mode);
  } catch {
    // Storage unavailable — the mode lasts for this session only.
  }
}

/** A usable puck height, or undefined when none is set. */
export function usablePuckHeight(height: number | undefined): number | undefined {
  return typeof height === "number" && Number.isFinite(height) && height > 0
    ? height
    : undefined;
}

/** A puck height (mm) in the display unit, with no trailing zeros: "3",
 * "2.5", "1.25" in mm (up to two decimals), "0.118" in inches (up to three). */
export function formatPuckHeight(height: number, unit: LengthUnit = "mm"): string {
  return String(Number(formatLength(height, unit)));
}

/**
 * Which way the pen-up command moves Z: +1 or −1. Jobs raise and lower the
 * pen with these commands, so they decide the direction, not the jog panel.
 * Undefined when the commands can't tell: a missing Z word, equal Z values,
 * or one command in machine coordinates (G53) and the other in work.
 */
export function penUpDirection(
  penUpCommand: string | undefined,
  penDownCommand: string | undefined,
): 1 | -1 | undefined {
  if (!penUpCommand || !penDownCommand) return undefined;
  const up = parsePenCommand(penUpCommand);
  const down = parsePenCommand(penDownCommand);
  if (up.z === null || down.z === null || up.machineZ !== down.machineZ) return undefined;
  const gap = up.z - down.z;
  if (!Number.isFinite(gap) || gap === 0) return undefined;
  return gap > 0 ? 1 : -1;
}

/**
 * The G-code that zeroes Z. On a puck the pen tip is `height` above the
 * paper, towards pen-up, so its current Z is `height` in the pen-up
 * direction. That direction comes from the pen commands; the jog panel's
 * invert setting is only the fallback when they don't show it.
 */
export function zeroZCommand(
  mode: ZeroZMode,
  puckHeightMM: number | undefined,
  pen: { penUpCommand?: string; penDownCommand?: string; invertZJogControls?: boolean },
): string {
  const height = mode === "puck" ? usablePuckHeight(puckHeightMM) : undefined;
  if (height === undefined) return "G10 L20 P1 Z0";
  const up =
    penUpDirection(pen.penUpCommand, pen.penDownCommand) ??
    (pen.invertZJogControls ? -1 : 1);
  return `G10 L20 P1 Z${(height * up).toFixed(3)}`;
}
