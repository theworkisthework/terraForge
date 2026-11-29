import { afterEach, describe, expect, it, vi } from "vitest";

const handlers = vi.hoisted(() => new Map<string, (...args: unknown[]) => unknown>());

vi.mock("electron", () => ({
  app: { whenReady: () => new Promise(() => {}) },
  ipcMain: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => handlers.set(channel, fn) },
  powerMonitor: { on: vi.fn() },
  powerSaveBlocker: { start: vi.fn(), stop: vi.fn() },
}));

import { notReadyReason, registerSchedulerIpcHandlers } from "../../../src/main/ipc/scheduler";
import { TaskManager } from "../../../src/tasks/taskManager";
import type { MachineStatus } from "../../../src/types";

const status = (state: MachineStatus["state"]) => ({ state }) as MachineStatus;
const NOW = 100_000;

describe("notReadyReason", () => {
  it("is ready when connected and freshly Idle", () => {
    expect(notReadyReason("wifi", { status: status("Idle"), at: NOW - 500 }, NOW)).toBeNull();
    expect(notReadyReason("serial", { status: status("Idle"), at: NOW }, NOW)).toBeNull();
  });

  it("refuses when not connected", () => {
    expect(notReadyReason(null, { status: status("Idle"), at: NOW }, NOW)).toMatch(/not connected/);
  });

  it("refuses when the last status is stale or missing", () => {
    expect(notReadyReason("wifi", null, NOW)).toMatch(/did not answer/);
    expect(notReadyReason("wifi", { status: status("Idle"), at: NOW - 60_000 }, NOW)).toMatch(/did not answer/);
  });

  it("refuses while another job runs, and in any other state", () => {
    expect(notReadyReason("wifi", { status: status("Run"), at: NOW }, NOW)).toMatch(/Another job/);
    expect(notReadyReason("wifi", { status: status("Hold"), at: NOW }, NOW)).toMatch(/Another job/);
    expect(notReadyReason("wifi", { status: status("Alarm"), at: NOW }, NOW)).toBe("The machine was in Alarm, not Idle");
  });
});

describe("registerSchedulerIpcHandlers", () => {
  afterEach(() => {
    vi.useRealTimers();
    handlers.clear();
  });

  /** Schedules a job a second out over Wi-Fi and lets its time come. */
  async function runScheduledStart(requestStatus: () => Promise<void>, initial: { status: MachineStatus; at: number }) {
    vi.useFakeTimers();
    let last = initial;
    const runFile = vi.fn().mockResolvedValue(undefined);
    const taskManager = new TaskManager();
    const outcomes: string[] = [];
    taskManager.on("task-update", (t) => outcomes.push(`${t.status}: ${t.label}${t.error ? ` (${t.error})` : ""}`));
    registerSchedulerIpcHandlers({
      getConnectionType: () => "wifi",
      getLastStatus: () => last,
      requestStatus: async () => {
        await requestStatus();
        last = { status: status("Idle"), at: Date.now() };
      },
      runFile,
      safeSend: vi.fn(),
      taskManager,
    });
    await handlers.get("scheduler:schedule")!(
      {},
      { name: "a.gcode", remotePath: "/a.gcode", filesystem: "sd", startAt: Date.now() + 1000, previewPath: "/a.gcode" },
    );
    await vi.advanceTimersByTimeAsync(1000);
    return { runFile, outcomes };
  }

  it("asks an idle Wi-Fi machine for its status rather than trusting an hours-old report", async () => {
    // FluidNC 4.1 sends no reports while idle, so the last one is old.
    const { runFile } = await runScheduledStart(async () => {}, {
      status: status("Idle"),
      at: Date.now() - 3 * 60 * 60_000,
    });
    expect(runFile).toHaveBeenCalledWith("/a.gcode", "sd");
  });

  it("skips the start when the machine does not answer and its last report is old", async () => {
    const { runFile, outcomes } = await runScheduledStart(
      () => Promise.reject(new Error("timeout")),
      { status: status("Idle"), at: Date.now() - 3 * 60 * 60_000 },
    );
    expect(runFile).not.toHaveBeenCalled();
    expect(outcomes.at(-1)).toBe(
      "error: Scheduled start skipped: a.gcode (The machine did not answer a status request)",
    );
  });
});
