/**
 * Whether the machine has been told to hold the pen up or down, worked out
 * from a FluidNC status report and the machine's pen commands.
 *
 * This is the commanded state, never the pen's physical position: FluidNC
 * reports where it drove Z, or what it set the spindle output to, with no
 * sensor on the pen. A pen that is missing, zeroed too high, or stuck can
 * still read as "down". Treat the result as information, not an interlock.
 *
 * "unknown" whenever the commands can't be told apart through the status
 * report — e.g. both set the same Z, or they drive an output (M62, a macro)
 * that the report doesn't include.
 */
export type PenState = "up" | "down" | "unknown";

interface PenCommands {
  penUpCommand: string;
  penDownCommand: string;
}

interface StatusLike {
  mpos: { x: number; y: number; z: number };
  wpos?: { x: number; y: number; z: number };
  spindleSpeed?: number;
}

/** Bed mesh Z offset at a work X/Y, as jobs generated with the mesh apply it. */
export type MeshOffsetAt = (x: number, y: number) => number;

interface ParsedPenCommand {
  /** Last Z word, if any. */
  z: number | null;
  /** Z is in machine coordinates (the command uses G53). */
  machineZ: boolean;
  /** Spindle speed set by M3/M4 with an S word, if any. */
  spindle: number | null;
}

const NUMBER = String.raw`(-?(?:\d+(?:\.\d*)?|\.\d+))`;

/** The command's G-code with comments removed, lines joined by spaces. */
function stripComments(command: string): string {
  return command
    .split(/\r?\n/)
    .map((line) => line.replace(/\([^)]*\)/g, " ").replace(/;.*$/, ""))
    .join(" ");
}

function lastWord(code: string, letter: string): number | null {
  const matches = [...code.matchAll(new RegExp(`${letter}\\s*${NUMBER}`, "gi"))];
  const value = matches.at(-1)?.[1];
  return value === undefined ? null : Number(value);
}

export function parsePenCommand(command: string): ParsedPenCommand {
  const code = stripComments(command);
  const spindleOn = /\bM0*[34](?!\d)/i.test(code);
  return {
    z: lastWord(code, "Z"),
    machineZ: /\bG0*53(?!\d)/i.test(code),
    spindle: spindleOn ? lastWord(code, "S") : null,
  };
}

/**
 * How far past the pen-down Z, towards pen-up, still counts as down — room
 * for bed-mesh offsets and rounding. Capped at half the up/down gap so a pen
 * that only lifts a little still reads as up when raised.
 */
export const PEN_DOWN_MARGIN_MM = 0.2;

/** Pick whichever target the live value sits closer to; a tie is unknown. */
function nearer(upDistance: number, downDistance: number): PenState {
  if (!Number.isFinite(upDistance) || !Number.isFinite(downDistance)) return "unknown";
  if (downDistance < upDistance) return "down";
  if (upDistance < downDistance) return "up";
  return "unknown";
}

export function penStateFromStatus(
  commands: PenCommands,
  status: StatusLike | null | undefined,
  meshOffsetAt?: MeshOffsetAt | null,
): PenState {
  if (!status) return "unknown";
  const up = parsePenCommand(commands.penUpCommand);
  const down = parsePenCommand(commands.penDownCommand);

  // Z-driven pens (servo, stepper, software solenoid). Down only at the
  // pen-down Z (within a small margin); anything further towards pen-up is
  // up, and anything past pen-down (pressing harder) is still down. Each
  // command is read in its own frame, so a G53 command uses machine Z.
  if (up.z !== null && down.z !== null) {
    const work = status.wpos ?? status.mpos;
    const liveZ = down.machineZ ? status.mpos.z : work.z;
    // Pen-up Z in pen-down's frame (the work offset is MPos − WPos).
    const wcoZ = status.mpos.z - work.z;
    const upZ =
      up.machineZ === down.machineZ ? up.z : up.machineZ ? up.z - wcoZ : up.z + wcoZ;
    const gap = upZ - down.z;
    if (!Number.isFinite(gap) || gap === 0 || !Number.isFinite(liveZ)) return "unknown";
    const sign = Math.sign(gap);
    // A job generated with the bed mesh shifts pen-down by the mesh offset
    // here; jogs and jobs without it don't. Down counts from whichever of
    // the two heights is further towards pen-up, so neither reads as up.
    const offset = meshOffsetAt?.(work.x, work.y) ?? 0;
    const meshLift = Number.isFinite(offset) ? Math.max(0, offset * sign) : 0;
    const towardsUp = (liveZ - down.z) * sign - meshLift;
    const margin = Math.min(PEN_DOWN_MARGIN_MM, Math.abs(gap) / 2);
    return towardsUp <= margin ? "down" : "up";
  }

  // Spindle-driven solenoids (M3 S0 / M3 S1). M5 isn't handled: whether the
  // report's spindle value drops to zero on M5 varies by firmware, so an M5
  // pen would risk showing a state the machine isn't in.
  if (up.z === null && down.z === null && up.spindle !== null && down.spindle !== null) {
    if (up.spindle === down.spindle || status.spindleSpeed === undefined) return "unknown";
    return nearer(
      Math.abs(status.spindleSpeed - up.spindle),
      Math.abs(status.spindleSpeed - down.spindle),
    );
  }

  return "unknown";
}
