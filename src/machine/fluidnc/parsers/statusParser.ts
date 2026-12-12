import type { MachineStatus } from "../../../types";

type Xyz = { x: number; y: number; z: number };

const WCO_RE = /WCO:([-\d.]+),([-\d.]+),([-\d.]+)/;

/**
 * Parses one status report. Grbl and FluidNC send `WCO` (the work offset)
 * only every 10–30 reports, not in each one, so a report without it needs
 * the last one seen (`lastWco`) to give the work position; without either,
 * the work position falls back to MPos.
 */
export function parseMachineStatus(raw: string, lastWco?: Xyz): MachineStatus {
  const stateMatch = raw.match(/<([^|>]+)/);
  const mposMatch = raw.match(/MPos:([-\d.]+),([-\d.]+),([-\d.]+)/);
  const wposMatch = raw.match(/WPos:([-\d.]+),([-\d.]+),([-\d.]+)/);
  const wcoMatch = raw.match(WCO_RE);
  const lnMatch = raw.match(/Ln:(\d+)(?:,(\d+))?/);
  // FS:feed,spindle — sent instead of F:feed when the firmware has a spindle.
  const fsMatch = raw.match(/FS:([-\d.]+),([-\d.]+)/);

  const stateStr = stateMatch?.[1] ?? "Unknown";
  const stateName = stateStr.split(":")[0];
  const validStates = [
    "Idle",
    "Run",
    "Hold",
    "Jog",
    "Alarm",
    "Door",
    "Check",
    "Home",
    "Sleep",
  ];
  const state = (
    validStates.includes(stateName) ? stateName : "Unknown"
  ) as MachineStatus["state"];

  const mpos = mposMatch
    ? { x: +mposMatch[1], y: +mposMatch[2], z: +mposMatch[3] }
    : { x: 0, y: 0, z: 0 };

  // Prefer explicit WPos when present. Otherwise derive from this report's
  // WCO, or the last one seen; else fall back to MPos.
  const wco = wcoMatch ? { x: +wcoMatch[1], y: +wcoMatch[2], z: +wcoMatch[3] } : lastWco;
  const wpos = wposMatch
    ? { x: +wposMatch[1], y: +wposMatch[2], z: +wposMatch[3] }
    : wco
      ? { x: mpos.x - wco.x, y: mpos.y - wco.y, z: mpos.z - wco.z }
      : { ...mpos };

  // The work offset, when it is known: reported now or before, or given by
  // an explicit WPos alongside MPos.
  const workOffset =
    wco ??
    (wposMatch && mposMatch
      ? { x: mpos.x - wpos.x, y: mpos.y - wpos.y, z: mpos.z - wpos.z }
      : undefined);

  const lineNum = lnMatch ? parseInt(lnMatch[1], 10) : undefined;
  const lineTotal =
    lnMatch?.[2] !== undefined ? parseInt(lnMatch[2], 10) : undefined;

  const feedRate = fsMatch ? +fsMatch[1] : undefined;
  const spindleSpeed = fsMatch ? +fsMatch[2] : undefined;

  return {
    raw,
    state,
    mpos,
    wpos,
    ...(workOffset ? { wco: workOffset } : {}),
    feedRate,
    spindleSpeed,
    lineNum,
    lineTotal,
  };
}

/**
 * A status parser for one connection, which remembers the last work offset
 * (WCO) reported, so reports without one still give the right work position.
 * Without it the work position would read as MPos for most reports.
 */
export function createStatusParser(): (raw: string) => MachineStatus {
  let lastWco: Xyz | undefined;
  return (raw) => {
    const m = raw.match(WCO_RE);
    if (m) lastWco = { x: +m[1], y: +m[2], z: +m[3] };
    return parseMachineStatus(raw, lastWco);
  };
}
