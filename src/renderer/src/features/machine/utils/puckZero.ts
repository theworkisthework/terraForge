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

/** "3", "2.5", "1.25": up to two decimals, no trailing zeros. */
export function formatPuckHeight(height: number): string {
  return String(Number(height.toFixed(2)));
}

/**
 * The G-code that zeroes Z. On a puck the pen tip is `height` above the
 * paper, so its current Z is +height, or −height when the machine's Z axis
 * points down (invertZJogControls).
 */
export function zeroZCommand(
  mode: ZeroZMode,
  puckHeightMM: number | undefined,
  invertZ: boolean,
): string {
  const height = mode === "puck" ? usablePuckHeight(puckHeightMM) : undefined;
  if (height === undefined) return "G10 L20 P1 Z0";
  const z = invertZ ? -height : height;
  return `G10 L20 P1 Z${z.toFixed(3)}`;
}
