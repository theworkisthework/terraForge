import { v4 as uuid } from "uuid";
import { useTaskStore } from "../../store/taskStore";
import { useCanvasStore } from "../../store/canvasStore";
import { selectJobControlsCanvasState } from "../../store/canvasSelectors";
import { parseGcode, type GcodeToolpath } from "../../utils/gcodeParser";
import { useShallow } from "zustand/react/shallow";

export interface JobFile {
  path: string;
  source: string;
  name: string;
}

/** A job ready to run: its file is on the machine and its preview loaded. */
interface PreparedJob {
  remotePath: string;
  filesystem: "sd" | "fs";
  /** Where the canvas preview came from: the local path for an uploaded file. */
  previewPath: string;
}

type UpsertTask = ReturnType<typeof useTaskStore.getState>["upsertTask"];

/**
 * Returns callbacks that start the selected job now, or schedule it to start
 * at a later time.
 *
 * Either way the job is prepared first:
 * 1. Local file — uploaded to the SD card.
 * 2. SD/internal file — its toolpath preview loaded if needed.
 * Scheduling prepares at once rather than when the start time comes, so a
 * failed upload is seen while someone is still at the machine.
 */
export function useJobStartHandler() {
  const upsertTask = useTaskStore((s) => s.upsertTask);
  const canvas = useCanvasStore(useShallow(selectJobControlsCanvasState));

  const ctx = (): CanvasCtx => ({
    gcodeSource: canvas.gcodeSource,
    gcodeToolpath: canvas.gcodeToolpath,
    setGcodeToolpath: canvas.setGcodeToolpath,
    setGcodeSource: canvas.setGcodeSource,
    selectToolpath: canvas.selectToolpath,
    setGcodePreviewLoading: canvas.setGcodePreviewLoading,
  });

  const startJob = async (effectiveJobFile: JobFile) => {
    if (effectiveJobFile.source === "local") {
      await startLocalFile(effectiveJobFile, ctx(), upsertTask);
    } else {
      await startRemoteFile(effectiveJobFile, ctx(), upsertTask);
    }
  };

  /** Resolves true once the job is scheduled. */
  const scheduleJob = async (file: JobFile, startAt: number): Promise<boolean> => {
    const prepared =
      file.source === "local"
        ? await uploadLocalFile(file, ctx(), upsertTask)
        : await prepareRemoteFile(file, ctx(), upsertTask);
    if (!prepared) return false;
    try {
      await window.terraForge.scheduler.schedule({
        name: file.name,
        remotePath: prepared.remotePath,
        filesystem: prepared.filesystem,
        startAt,
        previewPath: prepared.previewPath,
      });
      return true;
    } catch (err) {
      upsertTask({
        id: uuid(),
        type: "job-start",
        label: `Could not schedule ${file.name}`,
        progress: null,
        status: "error",
        error: String(err),
      });
      return false;
    }
  };

  return { startJob, scheduleJob };
}

/**
 * Loads the toolpath of a file on the machine into the canvas, so plot
 * progress and the ETA work once it runs. Best-effort: a job still runs
 * without them, so a failure is shown but not thrown.
 */
export async function loadRemotePreview(
  file: { path: string; name: string; source: "fs" | "sd" },
  ctx: Pick<CanvasCtx, "setGcodeToolpath" | "setGcodeSource" | "selectToolpath" | "setGcodePreviewLoading">,
  upsertTask: UpsertTask,
): Promise<void> {
  const previewTaskId = uuid();
  upsertTask({
    id: previewTaskId,
    type: "gcode-preview",
    label: `Loading preview for ${file.name}…`,
    progress: null,
    status: "running",
  });
  ctx.setGcodePreviewLoading(true);
  try {
    const text = await window.terraForge.fluidnc.fetchFileText(
      file.path,
      file.source === "sd" ? "sdcard" : "internal",
    );
    ctx.setGcodeToolpath(parseGcode(text));
    ctx.setGcodeSource({ path: file.path, name: file.name, source: file.source });
    ctx.selectToolpath(true);
    upsertTask({
      id: previewTaskId,
      type: "gcode-preview",
      label: `Preview loaded`,
      progress: 100,
      status: "completed",
    });
  } catch {
    upsertTask({
      id: previewTaskId,
      type: "gcode-preview",
      label: `Preview load failed`,
      progress: null,
      status: "error",
    });
  } finally {
    ctx.setGcodePreviewLoading(false);
  }
}

/** Loads the preview and uploads a local file. Null when the upload did not finish. */
async function uploadLocalFile(
  file: { name: string; path: string },
  ctx: CanvasCtx,
  upsertTask: UpsertTask,
): Promise<PreparedJob | null> {
  const { name, path: localPath } = file;
  const remotePath = "/" + name;
  const taskId = uuid();
  upsertTask({
    id: taskId,
    type: "file-upload",
    label: `Uploading ${name}…`,
    progress: 0,
    status: "running",
  });
  // Load toolpath before running so plot-progress/ETA tracking works from the start.
  // Best-effort: the job still runs without live tracking if this fails.
  if (ctx.gcodeSource?.path !== localPath || !ctx.gcodeToolpath) {
    try {
      const text = await window.terraForge.fs.readFile(localPath);
      const toolpath = parseGcode(text);
      ctx.setGcodeToolpath(toolpath);
      ctx.setGcodeSource({ path: localPath, name, source: "local" });
      ctx.selectToolpath(true);
    } catch {
      // ignore — preview/tracking is best-effort
    }
  }

  // The upload rejects when it fails and when it is cancelled. Either way the
  // file on the SD card is not the one just chosen — it may be an older file
  // of the same name — so the job must not start.
  try {
    await window.terraForge.fluidnc.uploadFile(taskId, localPath, remotePath);
  } catch (err) {
    // A cancelled upload already reads "cancelled"; leave that as it is.
    if (useTaskStore.getState().tasks[taskId]?.status !== "cancelled") {
      upsertTask({
        id: taskId,
        type: "file-upload",
        label: `Upload failed: ${name}`,
        progress: null,
        status: "error",
        error: String(err),
      });
    }
    return null;
  }
  return { remotePath, filesystem: "sd", previewPath: localPath };
}

/** Loads the preview of a file already on the machine, if it is not on the canvas. */
async function prepareRemoteFile(
  file: JobFile,
  ctx: CanvasCtx,
  upsertTask: UpsertTask,
): Promise<PreparedJob> {
  const source = file.source as "fs" | "sd";
  if (ctx.gcodeSource?.path !== file.path || !ctx.gcodeToolpath) {
    await loadRemotePreview({ path: file.path, name: file.name, source }, ctx, upsertTask);
  }
  return { remotePath: file.path, filesystem: source, previewPath: file.path };
}

async function startLocalFile(
  file: { name: string; path: string },
  ctx: CanvasCtx,
  upsertTask: UpsertTask,
) {
  const prepared = await uploadLocalFile(file, ctx, upsertTask);
  if (!prepared) return;
  const { name } = file;

  try {
    await window.terraForge.fluidnc.runFile(prepared.remotePath, "sd");
    upsertTask({
      id: uuid(),
      type: "job-start",
      label: `${name} started`,
      progress: 100,
      status: "completed",
    });
  } catch (err) {
    upsertTask({
      id: uuid(),
      type: "job-start",
      label: `Failed to start ${name}`,
      progress: null,
      status: "error",
      error: String(err),
    });
  }
}

interface CanvasCtx {
  gcodeSource: { path: string; name: string; source: string } | null;
  gcodeToolpath: GcodeToolpath | null;
  setGcodeToolpath: (tp: GcodeToolpath | null) => void;
  setGcodeSource: (
    src: { path: string; name: string; source: "local" | "fs" | "sd" } | null,
  ) => void;
  selectToolpath: (selected: boolean) => void;
  setGcodePreviewLoading: (loading: boolean) => void;
}

async function startRemoteFile(
  file: JobFile,
  ctx: CanvasCtx,
  upsertTask: UpsertTask,
) {
  const jobTaskId = uuid();
  upsertTask({
    id: jobTaskId,
    type: "job-start",
    label: `Starting ${file.name}…`,
    progress: null,
    status: "running",
  });
  try {
    await prepareRemoteFile(file, ctx, upsertTask);
    // Brief pause so the user can read the preview toast before the job begins
    await new Promise((r) => setTimeout(r, 1000));
    await window.terraForge.fluidnc.runFile(
      file.path,
      file.source as "fs" | "sd",
    );
    upsertTask({
      id: jobTaskId,
      type: "job-start",
      label: `${file.name} started`,
      progress: 100,
      status: "completed",
    });
  } catch (err) {
    upsertTask({
      id: jobTaskId,
      type: "job-start",
      label: `Failed to start ${file.name}`,
      progress: null,
      status: "error",
      error: String(err),
    });
  }
}
