import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  JobScheduler,
  LATE_START_GRACE_MS,
  MAX_TIMER_MS,
  type JobSchedulerDeps,
  type ScheduleOutcome,
} from "../../../src/main/scheduler/jobScheduler";
import type { ScheduledJob, ScheduleJobRequest } from "../../../src/types";

/**
 * A wall clock and a timer clock that can be moved apart, the way a sleeping
 * computer moves them: the wall clock jumps, timers do not run.
 */
function fakeClocks() {
  let wall = 1_000_000;
  let timers: { fn: () => void; due: number; id: number }[] = [];
  let timerNow = 0;
  let nextId = 1;
  return {
    now: () => wall,
    setTimer: (fn: () => void, ms: number) => {
      const id = nextId++;
      timers.push({ fn, due: timerNow + ms, id });
      return id;
    },
    clearTimer: (id: unknown) => {
      timers = timers.filter((t) => t.id !== id);
    },
    /** Both clocks move: the computer is awake. */
    advance(ms: number) {
      const end = timerNow + ms;
      for (;;) {
        const next = timers.filter((t) => t.due <= end).sort((a, b) => a.due - b.due)[0];
        if (!next) break;
        wall += next.due - timerNow;
        timerNow = next.due;
        timers = timers.filter((t) => t !== next);
        next.fn();
      }
      wall += end - timerNow;
      timerNow = end;
    },
    /** Only the wall clock moves: the computer is asleep. */
    sleep(ms: number) {
      wall += ms;
    },
    pending: () => timers.length,
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

let clocks: ReturnType<typeof fakeClocks>;
let deps: JobSchedulerDeps & {
  runFile: ReturnType<typeof vi.fn<JobSchedulerDeps["runFile"]>>;
  keepAwake: ReturnType<typeof vi.fn<JobSchedulerDeps["keepAwake"]>>;
};
let notReady: string | null;
let changes: (ScheduledJob | null)[];
let outcomes: ScheduleOutcome[];
let scheduler: JobScheduler;

function request(delayMs: number): ScheduleJobRequest {
  return {
    name: "plot.gcode",
    remotePath: "/plot.gcode",
    filesystem: "sd",
    startAt: clocks.now() + delayMs,
    previewPath: "/home/me/plot.gcode",
  };
}

beforeEach(() => {
  clocks = fakeClocks();
  notReady = null;
  changes = [];
  outcomes = [];
  deps = {
    now: clocks.now,
    setTimer: clocks.setTimer,
    clearTimer: clocks.clearTimer,
    newId: () => "job-1",
    runFile: vi.fn<JobSchedulerDeps["runFile"]>().mockResolvedValue(undefined),
    notReadyReason: async () => notReady,
    keepAwake: vi.fn<JobSchedulerDeps["keepAwake"]>(),
    onChange: (job) => changes.push(job),
    onOutcome: (o) => outcomes.push(o),
  };
  scheduler = new JobScheduler(deps);
});

describe("JobScheduler", () => {
  it("starts the job at its time and keeps the computer awake until then", async () => {
    scheduler.schedule(request(60 * 60_000));
    expect(deps.keepAwake).toHaveBeenLastCalledWith(true);
    expect(scheduler.get()?.state).toBe("waiting");

    clocks.advance(60 * 60_000 - 1);
    await flush();
    expect(deps.runFile).not.toHaveBeenCalled();

    clocks.advance(1);
    await flush();
    expect(deps.runFile).toHaveBeenCalledWith("/plot.gcode", "sd");
    expect(outcomes.map((o) => o.kind)).toEqual(["started"]);
    expect(scheduler.get()).toBeNull();
    expect(deps.keepAwake).toHaveBeenLastCalledWith(false);
    expect(changes.at(-1)).toBeNull();
  });

  it("never arms a timer longer than the cap", () => {
    const setTimer = vi.spyOn(deps, "setTimer");
    scheduler = new JobScheduler(deps);
    scheduler.schedule(request(10 * 60 * 60_000));
    expect(setTimer.mock.calls[0][1]).toBe(MAX_TIMER_MS);
  });

  it("skips the start, and says why, when the machine is not ready", async () => {
    scheduler.schedule(request(1000));
    notReady = "The machine was in Alarm, not Idle";
    clocks.advance(1000);
    await flush();
    expect(deps.runFile).not.toHaveBeenCalled();
    expect(outcomes).toEqual([
      expect.objectContaining({ kind: "skipped", reason: "The machine was in Alarm, not Idle" }),
    ]);
    expect(scheduler.get()).toBeNull();
  });

  it("reports a start the machine refused as failed", async () => {
    deps.runFile.mockRejectedValue(new Error("SD card missing"));
    scheduler.schedule(request(1000));
    clocks.advance(1000);
    await flush();
    expect(outcomes).toEqual([expect.objectContaining({ kind: "failed", reason: "SD card missing" })]);
    expect(scheduler.get()).toBeNull();
  });

  it("holds a start missed during sleep until the user answers", async () => {
    scheduler.schedule(request(10 * 60_000));
    clocks.sleep(2 * 60 * 60_000);
    scheduler.wake();
    await flush();
    expect(deps.runFile).not.toHaveBeenCalled();
    expect(scheduler.get()?.state).toBe("overdue");
    expect(changes.at(-1)?.state).toBe("overdue");
    // No timer is left to start it behind the user's back.
    expect(clocks.pending()).toBe(0);

    await scheduler.resolveOverdue(true);
    expect(deps.runFile).toHaveBeenCalledOnce();
    expect(outcomes.map((o) => o.kind)).toEqual(["started"]);
  });

  it("notices a missed start on its next tick even without a wake event", async () => {
    scheduler.schedule(request(10 * 60_000));
    clocks.sleep(2 * 60 * 60_000);
    clocks.advance(MAX_TIMER_MS);
    await flush();
    expect(scheduler.get()?.state).toBe("overdue");
  });

  it("starts a job whose time passed during a short sleep", async () => {
    scheduler.schedule(request(10_000));
    clocks.sleep(10_000 + LATE_START_GRACE_MS - 1);
    scheduler.wake();
    await flush();
    expect(deps.runFile).toHaveBeenCalledOnce();
  });

  it("re-arms for the remaining time after a sleep that ended early", async () => {
    scheduler.schedule(request(60 * 60_000));
    clocks.sleep(30 * 60_000);
    scheduler.wake();
    clocks.advance(30 * 60_000);
    await flush();
    expect(deps.runFile).toHaveBeenCalledOnce();
  });

  it("drops an overdue job when the user declines", async () => {
    scheduler.schedule(request(1000));
    clocks.sleep(LATE_START_GRACE_MS * 10);
    scheduler.wake();
    await flush();
    await scheduler.resolveOverdue(false);
    expect(deps.runFile).not.toHaveBeenCalled();
    expect(outcomes.map((o) => o.kind)).toEqual(["declined"]);
    expect(scheduler.get()).toBeNull();
    expect(deps.keepAwake).toHaveBeenLastCalledWith(false);
  });

  it("checks the machine again before a late start", async () => {
    scheduler.schedule(request(1000));
    clocks.sleep(LATE_START_GRACE_MS * 10);
    scheduler.wake();
    await flush();
    notReady = "The machine was not connected";
    await scheduler.resolveOverdue(true);
    expect(deps.runFile).not.toHaveBeenCalled();
    expect(outcomes).toEqual([expect.objectContaining({ kind: "skipped" })]);
  });

  it("cancels a waiting job", async () => {
    scheduler.schedule(request(1000));
    scheduler.cancel();
    clocks.advance(5000);
    await flush();
    expect(deps.runFile).not.toHaveBeenCalled();
    expect(scheduler.get()).toBeNull();
    expect(clocks.pending()).toBe(0);
    expect(deps.keepAwake).toHaveBeenLastCalledWith(false);
  });

  it("holds one job at a time", () => {
    scheduler.schedule(request(1000));
    expect(() => scheduler.schedule(request(2000))).toThrow("already scheduled");
  });

  it("refuses a start time that has passed, or a malformed request", () => {
    expect(() => scheduler.schedule(request(0))).toThrow("already passed");
    expect(() => scheduler.schedule({ ...request(1000), filesystem: "usb" as never })).toThrow();
    expect(() => scheduler.schedule({ ...request(1000), startAt: Number.NaN })).toThrow();
    expect(() => scheduler.schedule({ ...request(1000), remotePath: "" })).toThrow();
    expect(scheduler.get()).toBeNull();
    expect(deps.keepAwake).not.toHaveBeenCalled();
  });
});
