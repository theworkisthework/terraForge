import { useState, type ReactNode } from "react";
import { Clock, Pause, Play, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Button } from "../ui";
import type { ButtonVariant } from "../ui";
import { ConfirmDialog } from "../ConfirmDialog";
import { useMachineStore } from "../../store/machineStore";
import { useCanvasStore } from "../../store/canvasStore";
import { selectJobControlsCanvasState } from "../../store/canvasSelectors";
import { useStableMachineState } from "../../hooks/useStableMachineState";
import { useJobStartHandler } from "./useJobStartHandler";
import { useBedMeshOriginGuard } from "../../features/machine/hooks/useBedMeshOriginGuard";
import { sendJobControl } from "../../features/machine/utils/jobControl";
import { useJobEta } from "./useJobEta";
import { JobProgress } from "./JobProgress";
import { JobFileIndicator } from "./JobFileIndicator";
import { useScheduleStore } from "../../store/scheduleStore";
import { ScheduleJobDialog } from "../../features/scheduling/ScheduleJobDialog";
import { ScheduledJobPanel } from "../../features/scheduling/ScheduledJobPanel";

const GCODE_EXTS = [
  ".gcode",
  ".nc",
  ".g",
  ".gc",
  ".gco",
  ".ngc",
  ".ncc",
  ".cnc",
  ".tap",
];
const isGcodeFile = (name: string) =>
  GCODE_EXTS.some((e) => name.toLowerCase().endsWith(e));

export function JobControls() {
  const connected = useMachineStore((s) => s.connected);
  const status = useMachineStore((s) => s.status);
  const selectedJobFile = useMachineStore((s) => s.selectedJobFile);
  const activeConfig = useMachineStore((s) => s.activeConfig());
  const {
    gcodeSource,
    gcodeToolpath,
    toolpathSelected,
    gcodePreviewLoading,
    plotProgressFrontierIndex,
  } = useCanvasStore(useShallow(selectJobControlsCanvasState));

  // When the canvas toolpath is selected and has a local file source, use it
  // as the job file even if nothing is explicitly set in the file browser.
  const effectiveJobFile =
    selectedJobFile ??
    (toolpathSelected && gcodeSource
      ? {
          path: gcodeSource.path,
          source: gcodeSource.source,
          name: gcodeSource.name,
        }
      : null);
  const [showAbortConfirm, setShowAbortConfirm] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const scheduledJob = useScheduleStore((s) => s.scheduledJob);
  const displayState = useStableMachineState(status?.state);

  const jobFileValid =
    effectiveJobFile != null && isGcodeFile(effectiveJobFile.name);

  const isRunning = displayState === "Run";
  const isHeld = displayState === "Hold";
  const isActive = isRunning || isHeld;

  const lineNum = status?.lineNum;
  const lineTotal = status?.lineTotal;
  const progress =
    lineNum != null && lineTotal != null && lineTotal > 0
      ? Math.round((lineNum / lineTotal) * 100)
      : null;

  const { etaLabel, etaTimeLabel } = useJobEta({
    status,
    isRunning,
    isHeld,
    segments: gcodeToolpath?.segments,
    activeConfig,
    plotProgressFrontierIndex,
  });

  const { startJob, scheduleJob } = useJobStartHandler();
  const meshGuard = useBedMeshOriginGuard();

  const btn = (
    label: string,
    onClick: () => void,
    variant: ButtonVariant = "secondary",
    disabled = false,
    title?: string,
    icon?: ReactNode,
  ) => (
    <Button
      variant={variant}
      className="w-full"
      disabled={disabled || !connected}
      title={title}
      onClick={onClick}
      icon={icon}
    >
      {label}
    </Button>
  );

  return (
    <div className="flex flex-col h-full p-3 gap-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-content-muted mb-1">
        Job
      </span>

      <JobProgress
        isActive={isActive}
        gcodePreviewLoading={gcodePreviewLoading}
        isHeld={isHeld}
        progress={progress}
        lineNum={lineNum ?? null}
        lineTotal={lineTotal ?? null}
        etaLabel={etaLabel}
        etaTimeLabel={etaTimeLabel}
      />

      <JobFileIndicator
        effectiveJobFile={effectiveJobFile}
        jobFileValid={jobFileValid}
        isActive={isActive}
      />

      {/* A scheduled job takes the Start button's place until it starts or is cancelled. */}
      {scheduledJob && <ScheduledJobPanel job={scheduledJob} />}

      {/* Start — only when idle */}
      {!isActive && !scheduledJob && (
        <StartJobRow
          connected={connected}
          file={jobFileValid ? effectiveJobFile : null}
          disabled={gcodePreviewLoading}
          onStart={() => {
            if (effectiveJobFile) meshGuard.guard(() => void startJob(effectiveJobFile));
          }}
          onSchedule={() => meshGuard.guard(() => setShowSchedule(true))}
        />
      )}

      {meshGuard.dialog}

      {showSchedule && effectiveJobFile && (
        <ScheduleJobDialog
          fileName={effectiveJobFile.name}
          onCancel={() => setShowSchedule(false)}
          onSchedule={(startAt) => {
            setShowSchedule(false);
            void scheduleJob(effectiveJobFile, startAt);
          }}
        />
      )}

      {/* Pause — only while running */}
      {isRunning &&
        btn(
          "Pause",
          async () => {
            await sendJobControl("pause");
          },
          "secondary",
          false,
          "Pause the running job (resume with Resume)",
          <Pause className="h-3.5 w-3.5" strokeWidth={2.25} />,
        )}

      {/* Resume — only while held */}
      {isHeld &&
        btn(
          "Resume",
          async () => {
            await sendJobControl("resume");
          },
          "primary",
          false,
          "Resume the paused job",
          <Play className="h-3.5 w-3.5" strokeWidth={2.25} />,
        )}

      {/* Abort — while running or held */}
      {isActive &&
        btn(
          "Abort",
          () => setShowAbortConfirm(true),
          "danger",
          false,
          "Immediately stop the job and cancel remaining moves",
          <X className="h-3.5 w-3.5" strokeWidth={2.25} />,
        )}

      {showAbortConfirm && (
        <ConfirmDialog
          title="Abort Job"
          message="Abort the current job? The machine will stop immediately and remaining moves will be cancelled."
          confirmLabel="Abort"
          onConfirm={async () => {
            setShowAbortConfirm(false);
            await sendJobControl("abort");
          }}
          onCancel={() => setShowAbortConfirm(false)}
        />
      )}

      <div className="mt-auto" />
    </div>
  );
}

/** Start job, and beside it the button that schedules it for later instead. */
function StartJobRow({
  connected,
  file,
  disabled,
  onStart,
  onSchedule,
}: {
  connected: boolean;
  /** The job file, or null when there is no valid G-code file to run. */
  file: { name: string; source: string } | null;
  disabled: boolean;
  onStart: () => void;
  onSchedule: () => void;
}) {
  const off = !connected || !file || disabled;
  const noFile = "Select a G-code file in the File Browser first";
  return (
    <div className="flex gap-1.5">
      <Button
        variant="primary"
        className="flex-1 min-w-0"
        disabled={off}
        title={
          file
            ? file.source === "local"
              ? `Upload ${file.name} to SD card then run`
              : `Run ${file.name} on the machine`
            : noFile
        }
        onClick={onStart}
        icon={<Play className="h-3.5 w-3.5" strokeWidth={2.25} />}
      >
        Start job
      </Button>
      <Button
        variant="secondary"
        aria-label="Schedule job"
        title={file ? `Start ${file.name} at a later time` : noFile}
        disabled={off}
        onClick={onSchedule}
        icon={<Clock className="h-3.5 w-3.5" strokeWidth={2.25} />}
      />
    </div>
  );
}
