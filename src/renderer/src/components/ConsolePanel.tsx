import { useEffect, useRef, useState } from "react";
import {
  consoleExportFileName,
  consoleText,
  useConsoleStore,
} from "../store/consoleStore";
import { useMachineStore } from "../store/machineStore";
import { useAppConfigStore } from "../store/appConfigStore";
import { ConfirmDialog } from "./ConfirmDialog";
import { useStableMachineState } from "../hooks/useStableMachineState";
import { sendJobControl } from "../features/machine/utils/jobControl";
import { ConsoleToolbar } from "./ConsolePanel/ConsoleToolbar";
import { ConsoleLog } from "./ConsolePanel/ConsoleLog";
import { ConsoleInput } from "./ConsolePanel/ConsoleInput";

interface ConsolePanelProps {
  collapsed?: boolean;
}

export function ConsolePanel({ collapsed = false }: ConsolePanelProps) {
  const lines = useConsoleStore((s) => s.lines);
  const firstLineSeq = useConsoleStore((s) => s.firstLineSeq);
  const clear = useConsoleStore((s) => s.clear);
  const appendLine = useConsoleStore((s) => s.appendLine);
  const status = useMachineStore((s) => s.status);
  const connected = useMachineStore((s) => s.connected);
  const setConnected = useMachineStore((s) => s.setConnected);
  const showMachineCoordinates = useAppConfigStore(
    (s) => s.showMachineCoordinates,
  );
  const [resetting, setResetting] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const displayState = useStableMachineState(status?.state);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copiedTimerRef.current), []);

  const isAlarm = displayState === "Alarm";

  const handleSend = async (cmd: string) => {
    appendLine(`> ${cmd}`);
    try {
      await window.terraForge.fluidnc.sendCommand(cmd);
    } catch (err) {
      appendLine(`[error] ${String(err)}`);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(consoleText());
      setCopied(true);
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      appendLine(`[error] Could not copy the console: ${String(err)}`);
    }
  };

  const handleExport = async () => {
    // Taken now, so the file holds what was on screen when Export was clicked.
    const text = consoleText();
    try {
      const dest = await window.terraForge.fs.saveFileDialog(
        consoleExportFileName(),
      );
      if (!dest) return;
      await window.terraForge.fs.writeFile(dest, text);
      appendLine(`[terraForge] Console saved to ${dest}`);
    } catch (err) {
      appendLine(`[error] Could not save the console: ${String(err)}`);
    }
  };

  const doFirmwareReset = async () => {
    setShowRestartConfirm(false);
    setResetting(true);
    try {
      appendLine("[terraForge] Sending firmware restart…");
      await window.terraForge.fluidnc.sendCommand("[ESP444]RESTART");
    } catch {
      // Expected — the machine reboots and drops the connection mid-request.
    } finally {
      await window.terraForge.fluidnc.disconnectWebSocket();
      setConnected(false);
      appendLine("[terraForge] Controller restarting — reconnect when ready.");
      setResetting(false);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {showRestartConfirm && (
        <ConfirmDialog
          title="Restart Firmware?"
          message="This reboots the controller (ESP32 restart). The connection will drop and you will need to reconnect."
          confirmLabel="Restart"
          variant="warning"
          onConfirm={doFirmwareReset}
          onCancel={() => setShowRestartConfirm(false)}
        />
      )}

      <div className="shrink-0" style={{ height: 28 }}>
        <ConsoleToolbar
          status={status}
          connected={connected}
          isAlarm={isAlarm}
          displayState={displayState}
          showMachineCoordinates={showMachineCoordinates}
          resetting={resetting}
          showRestartConfirm={showRestartConfirm}
          collapsed={collapsed}
          onEmergencyStop={() => {
            // Nothing is moving when Idle; a Feed Hold would only park the
            // machine in Hold, which the UI reads as a paused job.
            if (status?.state === "Idle") return;
            void sendJobControl("pause");
          }}
          onFirmwareReset={() => setShowRestartConfirm(true)}
          onClear={clear}
          hasOutput={lines.length > 0}
          copied={copied}
          onCopy={() => void handleCopy()}
          onExport={() => void handleExport()}
          onAlarmClear={() => window.terraForge.fluidnc.sendCommand("$X")}
        />
      </div>

      {/* The log (flex-1 min-h-0) is the only element that absorbs resize;
          header and input keep their natural height. Near minimum height the
          input clips smoothly under overflow-hidden instead of snapping shut. */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <ConsoleLog lines={lines} firstLineSeq={firstLineSeq} />
        <ConsoleInput connected={connected} onSend={handleSend} />
      </div>
    </div>
  );
}
