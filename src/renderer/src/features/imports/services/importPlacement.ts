/**
 * Where a new import lands on the bed: flush against the machine origin's
 * corner, or centred on the bed when the origin is the centre.
 */
import type { MachineConfig } from "../../../../../types";

const DEFAULT_BED_WIDTH_MM = 220;
const DEFAULT_BED_HEIGHT_MM = 200;

/**
 * The `x`/`y` for an import `objW` × `objH` mm in size.
 *
 * `x` is the import's left edge measured from the bed's left edge. `y`
 * depends on the frame: for `bottom-*` origins it is the bottom edge measured
 * up from the bed's bottom; for `top-*` and `center` the top edge is drawn
 * at `y + objH` below the bed's top, so a flush top edge needs `y = -objH`.
 */
export function initialImportPosition(
  objW: number,
  objH: number,
  machine: MachineConfig | undefined,
): { x: number; y: number } {
  const origin = machine?.origin ?? "bottom-left";
  const bedW = machine?.bedWidth ?? DEFAULT_BED_WIDTH_MM;
  if (origin === "center") {
    const bedH = machine?.bedHeight ?? DEFAULT_BED_HEIGHT_MM;
    // Top edge at bedH/2 − objH/2 below the top: y + objH = bedH/2 − objH/2.
    return { x: (bedW - objW) / 2, y: bedH / 2 - (3 * objH) / 2 };
  }
  return {
    x: origin === "bottom-right" || origin === "top-right" ? bedW - objW : 0,
    y: origin === "top-left" || origin === "top-right" ? -objH : 0,
  };
}
