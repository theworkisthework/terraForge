import { useState, type ReactNode } from "react";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { useMachineStore } from "../../../store/machineStore";
import {
  bedMeshOriginShift,
  isValidBedMesh,
  supportsBedMeshZCompensation,
} from "../../../../../types/bedMesh";
import type { MachineConfig, MachineStatus } from "../../../../../types";

/**
 * Why a job shouldn't start without asking: the active machine applies a bed
 * mesh, and work X0 Y0 has moved from where that mesh was calibrated. The
 * mesh is looked up at job coordinates, so it would correct the wrong part
 * of the bed. Null when there is nothing to warn about.
 */
export function bedMeshOriginWarning(
  config: MachineConfig | undefined,
  status: MachineStatus | null | undefined,
): string | null {
  if (!config?.bedMeshEnabled || !supportsBedMeshZCompensation(config)) return null;
  const mesh = isValidBedMesh(config.bedMesh) ? config.bedMesh : null;
  const shift = bedMeshOriginShift(mesh, status?.wco);
  if (!mesh || !shift) return null;
  const mm = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(1)} mm`;
  return (
    `X0 Y0 has moved ${mm(shift.dx)} in X and ${mm(shift.dy)} in Y since the bed mesh ` +
    `"${mesh.name}" was calibrated, so its height corrections won't line up with the bed. ` +
    `To fix this, home and set X0 Y0 at the homed position, and place the paper with ` +
    `Page Position in the machine's settings instead.`
  );
}

/**
 * Asks before a job starts if the bed mesh no longer lines up with X0 Y0
 * (see bedMeshOriginWarning). `guard(start)` runs `start` straight away when
 * all is well, or once the user confirms; render `dialog` for the question.
 */
export function useBedMeshOriginGuard(): {
  guard: (start: () => void) => void;
  dialog: ReactNode;
} {
  const [pending, setPending] = useState<{ start: () => void; message: string } | null>(null);

  const guard = (start: () => void) => {
    const { activeConfig, status } = useMachineStore.getState();
    const message = bedMeshOriginWarning(activeConfig(), status);
    if (message) setPending({ start, message });
    else start();
  };

  const dialog = pending ? (
    <ConfirmDialog
      title="Bed mesh won't line up"
      message={pending.message}
      confirmLabel="Start anyway"
      variant="warning"
      onConfirm={() => {
        setPending(null);
        pending.start();
      }}
      onCancel={() => setPending(null)}
    />
  ) : null;

  return { guard, dialog };
}
