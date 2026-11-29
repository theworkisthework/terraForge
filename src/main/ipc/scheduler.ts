import { app, ipcMain, powerMonitor, powerSaveBlocker } from "electron";
import { randomUUID } from "crypto";
import { JobScheduler, type ScheduleOutcome } from "../scheduler/jobScheduler";
import { TaskManager } from "../../tasks/taskManager";
import type { MachineStatus, ScheduleJobRequest } from "../../types";

/**
 * A status report older than this cannot be trusted on its own. Over USB
 * reports arrive every 500 ms. Over Wi-Fi, FluidNC 4.1 reports only some
 * changes, so an idle machine can go quiet for hours: the scheduler asks for
 * a fresh report before starting, and only falls back on the last one, if it
 * is this recent, when the machine does not answer.
 */
const STATUS_STALE_MS = 10_000;

export interface SchedulerIpcOptions {
  getConnectionType: () => "wifi" | "serial" | null;
  /** The last status report from the machine, and when it arrived. */
  getLastStatus: () => { status: MachineStatus; at: number } | null;
  /**
   * Asks the machine for a status report; the answer arrives through
   * `getLastStatus`. Rejects when the machine did not answer.
   */
  requestStatus: () => Promise<void>;
  runFile: (remotePath: string, filesystem: "sd" | "fs") => Promise<void>;
  safeSend: (channel: string, ...args: unknown[]) => void;
  taskManager: TaskManager;
}

/** Why the machine cannot start a job now, or null when it can. */
export function notReadyReason(
  connectionType: "wifi" | "serial" | null,
  last: { status: MachineStatus; at: number } | null,
  now: number,
): string | null {
  if (connectionType === null) return "The machine was not connected";
  if (!last || now - last.at > STATUS_STALE_MS) return "The machine did not answer a status request";
  const state = last.status.state;
  if (state === "Idle") return null;
  if (state === "Run" || state === "Hold" || state === "Door") return "Another job was running";
  return `The machine was in ${state}, not Idle`;
}

export function registerSchedulerIpcHandlers(options: SchedulerIpcOptions): JobScheduler {
  const { getConnectionType, getLastStatus, requestStatus, runFile, safeSend, taskManager } = options;
  let blockerId: number | null = null;

  const scheduler = new JobScheduler({
    now: () => Date.now(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    newId: () => randomUUID(),
    runFile,
    notReadyReason: async () => {
      if (getConnectionType() === null) return notReadyReason(null, null, Date.now());
      // The last report may be hours old; ask for the state as it is now.
      await requestStatus().catch(() => {});
      return notReadyReason(getConnectionType(), getLastStatus(), Date.now());
    },
    keepAwake: (on) => {
      if (on && blockerId === null) {
        blockerId = powerSaveBlocker.start("prevent-app-suspension");
      } else if (!on && blockerId !== null) {
        powerSaveBlocker.stop(blockerId);
        blockerId = null;
      }
    },
    onChange: (job) => safeSend("scheduler:update", job),
    onOutcome: (outcome) => {
      reportOutcome(taskManager, outcome);
      if (outcome.kind === "started") safeSend("scheduler:started", outcome.job);
    },
  });

  // powerMonitor cannot be used before the app is ready.
  void app.whenReady().then(() => powerMonitor.on("resume", () => scheduler.wake()));

  ipcMain.handle("scheduler:schedule", (_e, request: ScheduleJobRequest) => scheduler.schedule(request));
  ipcMain.handle("scheduler:cancel", () => scheduler.cancel());
  ipcMain.handle("scheduler:get", () => scheduler.get());
  ipcMain.handle("scheduler:resolveOverdue", (_e, start: unknown) => scheduler.resolveOverdue(start === true));

  return scheduler;
}

/** Each outcome is a toast; a start that did not happen stays until dismissed. */
function reportOutcome(taskManager: TaskManager, outcome: ScheduleOutcome): void {
  const id = randomUUID();
  const { name } = outcome.job;
  switch (outcome.kind) {
    case "started":
      taskManager.create(id, "job-start", `${name} started (scheduled)`);
      taskManager.complete(id);
      return;
    case "skipped":
      taskManager.create(id, "job-start", `Scheduled start skipped: ${name}`);
      taskManager.fail(id, outcome.reason);
      return;
    case "failed":
      taskManager.create(id, "job-start", `Scheduled start failed: ${name}`);
      taskManager.fail(id, outcome.reason);
      return;
    case "declined":
      taskManager.create(id, "job-start", `Scheduled start cancelled: ${name}`);
      taskManager.cancel(id);
      return;
  }
}
