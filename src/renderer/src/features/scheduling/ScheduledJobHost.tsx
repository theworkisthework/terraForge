import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { loadRemotePreview } from "../../components/JobControls/useJobStartHandler";
import { useCanvasStore } from "../../store/canvasStore";
import { selectJobControlsCanvasState } from "../../store/canvasSelectors";
import { useScheduleStore } from "../../store/scheduleStore";
import { useTaskStore } from "../../store/taskStore";
import { formatStartTime } from "./scheduleTime";

/**
 * Keeps the window's copy of the scheduled job in step with the main
 * process, and asks what to do when a start was missed. Mounted once, at the
 * app root, so it works whichever panels are open.
 */
export function ScheduledJobHost() {
  const scheduledJob = useScheduleStore((s) => s.scheduledJob);
  const setScheduledJob = useScheduleStore((s) => s.setScheduledJob);
  const upsertTask = useTaskStore((s) => s.upsertTask);
  const { setGcodeToolpath, setGcodeSource, selectToolpath, setGcodePreviewLoading } = useCanvasStore(
    useShallow(selectJobControlsCanvasState),
  );

  useEffect(() => {
    // A reloaded window picks up a job scheduled before it loaded.
    void window.terraForge.scheduler
      .get()
      .then(setScheduledJob)
      .catch(() => {});
    const offUpdate = window.terraForge.scheduler.onUpdate(setScheduledJob);
    // The canvas may have moved on to another file since the job was
    // scheduled. Load the job's own toolpath so progress and ETA follow it.
    const offStarted = window.terraForge.scheduler.onStarted((job) => {
      if (useCanvasStore.getState().gcodeSource?.path === job.previewPath) return;
      void loadRemotePreview(
        { path: job.remotePath, name: job.name, source: job.filesystem },
        { setGcodeToolpath, setGcodeSource, selectToolpath, setGcodePreviewLoading },
        upsertTask,
      );
    });
    return () => {
      offUpdate();
      offStarted();
    };
  }, [setScheduledJob, upsertTask, setGcodeToolpath, setGcodeSource, selectToolpath, setGcodePreviewLoading]);

  if (scheduledJob?.state !== "overdue") return null;

  return (
    <ConfirmDialog
      title="Scheduled Start Missed"
      message={`${scheduledJob.name} was due to start at ${formatStartTime(
        scheduledJob.startAt,
        Date.now(),
      )}, but terraForge could not start it then — the computer may have been asleep.\n\nStart it now?`}
      confirmLabel="Start now"
      cancelLabel="Don't start"
      onConfirm={() => void window.terraForge.scheduler.resolveOverdue(true)}
      onCancel={() => void window.terraForge.scheduler.resolveOverdue(false)}
    />
  );
}
