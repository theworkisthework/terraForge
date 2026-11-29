import { Button } from "../ui";
import type { MachineStatus } from "../../../../types";
import { useDisplayUnit } from "../../hooks/useDisplayUnit";
import { formatLength, type LengthUnit } from "../../utils/units";

/** "X:1.00 Y:2.00 Z:0.50" in the display unit. */
function formatPosition(p: { x: number; y: number; z: number }, unit: LengthUnit): string {
  return `X:${formatLength(p.x, unit)} Y:${formatLength(p.y, unit)} Z:${formatLength(p.z, unit)}`;
}
import { AlertTriangle, Check, CircleStop, Copy, Download } from "lucide-react";

interface ConsoleToolbarProps {
  status: MachineStatus | null;
  connected: boolean;
  isAlarm: boolean;
  /** Absent until the machine has reported a state. */
  displayState: MachineStatus["state"] | null | undefined;
  showMachineCoordinates: boolean;
  resetting: boolean;
  showRestartConfirm: boolean;
  collapsed?: boolean;
  onEmergencyStop: () => void;
  onFirmwareReset: () => void;
  onClear: () => void;
  /** False while the console is empty: Copy and Export have nothing to do. */
  hasOutput: boolean;
  /** Shows a tick on Copy briefly after the buffer reaches the clipboard. */
  copied: boolean;
  onCopy: () => void;
  onExport: () => void;
  onAlarmClear: () => void;
}

/**
 * Header bar for the console panel — title, alarm badge, machine state chip,
 * position readout, restart FW button, and copy / export / clear buttons.
 */
export function ConsoleToolbar({
  status,
  connected,
  isAlarm,
  displayState,
  showMachineCoordinates,
  resetting,
  showRestartConfirm,
  collapsed = false,
  onEmergencyStop,
  onFirmwareReset,
  onClear,
  hasOutput,
  copied,
  onCopy,
  onExport,
  onAlarmClear,
}: ConsoleToolbarProps) {
  const unit = useDisplayUnit();
  return (
    <div
      className={`relative flex items-center justify-between px-3 py-1 ${collapsed ? "" : "border-b border-border-ui"}`}
      style={{ height: 28, minHeight: 28, maxHeight: 28 }}
    >
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-content-muted">
          Console
        </span>
        {status &&
          (isAlarm ? (
            <Button
              onClick={onAlarmClear}
              disabled={!connected}
              title="Clear alarm ($X)"
              className="text-xs px-2 py-0.5 rounded bg-red-900 text-red-300 hover:bg-red-700 hover:text-white disabled:opacity-50 animate-pulse"
            >
              <span className="inline-flex items-center gap-1">
                <AlertTriangle size={12} strokeWidth={2.25} />
                <span>ALARM — click to unlock</span>
              </span>
            </Button>
          ) : (
            <span
              className={`text-xs px-2 py-0.5 rounded ${
                displayState === "Run"
                  ? "bg-green-900 text-green-300"
                  : "bg-secondary text-content-muted"
              }`}
            >
              {displayState}
            </span>
          ))}
        {status?.wpos && (
          <span className="text-xs text-content-faint">
            {showMachineCoordinates ? "Local: " : ""}
            {formatPosition(status.wpos, unit)}
            {showMachineCoordinates && status?.mpos && (
              <span> [Machine: {formatPosition(status.mpos, unit)}]</span>
            )}
          </span>
        )}
      </div>
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
        <Button
          variant="danger"
          size="xs"
          onClick={onEmergencyStop}
          disabled={!connected}
          title="Emergency stop: immediately halt all motion (Feed Hold)"
          icon={<CircleStop size={12} strokeWidth={2.5} />}
        >
          <span className="relative top-[0.5px]">E-STOP</span>
        </Button>
      </div>
      <div className="flex items-center gap-2">
        {connected && (
          <Button
            variant="secondary"
            size="xs"
            onClick={onFirmwareReset}
            disabled={resetting || showRestartConfirm}
            title="Restart firmware (ESP32 reboot) — use when controller is stuck"
          >
            {resetting ? "Restarting…" : "Restart FW"}
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onCopy}
          disabled={!hasOutput}
          title="Copy the whole console to the clipboard"
          aria-label="Copy console"
        >
          {copied ? (
            <Check size={12} strokeWidth={2.25} />
          ) : (
            <Copy size={12} strokeWidth={2.25} />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onExport}
          disabled={!hasOutput}
          title="Save the console to a text file"
          aria-label="Export console"
        >
          <Download size={12} strokeWidth={2.25} />
        </Button>
        <Button variant="ghost" size="xs" onClick={onClear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
