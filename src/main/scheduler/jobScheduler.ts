import type { ScheduledJob, ScheduleJobRequest } from "../../types";

/**
 * A start this much past its time still counts as on time. Beyond it the
 * computer must have been asleep (or the process stalled), and starting a
 * machine hours late with nobody there is not something to do unasked.
 */
export const LATE_START_GRACE_MS = 60_000;

/**
 * The timer is never armed for longer than this. Timers run on a clock that
 * stops while the computer sleeps, so one long timer would fire late by the
 * length of the sleep. Short ones re-read the wall clock on every tick.
 */
export const MAX_TIMER_MS = 15_000;

export type ScheduleOutcome =
  | { kind: "started"; job: ScheduledJob }
  | { kind: "skipped"; job: ScheduledJob; reason: string }
  | { kind: "failed"; job: ScheduledJob; reason: string }
  | { kind: "declined"; job: ScheduledJob };

export interface JobSchedulerDeps {
  now: () => number;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
  newId: () => string;
  runFile: (remotePath: string, filesystem: "sd" | "fs") => Promise<void>;
  /**
   * Null when the machine can start a job now, otherwise why it cannot.
   * May ask the machine for its status first.
   */
  notReadyReason: () => Promise<string | null>;
  /** Keeps the computer from suspending while a job waits. */
  keepAwake: (on: boolean) => void;
  onChange: (job: ScheduledJob | null) => void;
  onOutcome: (outcome: ScheduleOutcome) => void;
}

/**
 * Holds at most one job set to start at a later time, and starts it then.
 *
 * Nothing is saved: quitting terraForge drops the scheduled job.
 */
export class JobScheduler {
  private job: ScheduledJob | null = null;
  private timer: unknown = null;
  /** True while runFile is in flight, so a second tick cannot start it twice. */
  private starting = false;

  constructor(private readonly deps: JobSchedulerDeps) {}

  get(): ScheduledJob | null {
    return this.job ? { ...this.job } : null;
  }

  schedule(request: ScheduleJobRequest): ScheduledJob {
    if (this.job) throw new Error("A job is already scheduled");
    validateRequest(request, this.deps.now());
    this.job = {
      id: this.deps.newId(),
      name: request.name,
      remotePath: request.remotePath,
      filesystem: request.filesystem,
      startAt: request.startAt,
      previewPath: request.previewPath,
      state: "waiting",
    };
    this.deps.keepAwake(true);
    this.emitChange();
    this.arm();
    return this.get()!;
  }

  cancel(): void {
    if (!this.job || this.starting) return;
    this.clear();
  }

  /**
   * The computer woke up. The timer may have slept through the start time,
   * so look at the clock now instead of waiting for the next tick.
   */
  wake(): void {
    if (this.job?.state === "waiting") this.arm();
  }

  /** The user's answer for an overdue job. */
  async resolveOverdue(start: boolean): Promise<void> {
    const job = this.job;
    if (!job || job.state !== "overdue" || this.starting) return;
    if (!start) {
      this.clear();
      this.deps.onOutcome({ kind: "declined", job });
      return;
    }
    await this.start();
  }

  private arm(): void {
    this.disarm();
    const job = this.job;
    if (!job || job.state !== "waiting") return;
    const remaining = job.startAt - this.deps.now();
    if (remaining <= 0) {
      void this.due();
      return;
    }
    this.timer = this.deps.setTimer(() => {
      this.timer = null;
      this.arm();
    }, Math.min(remaining, MAX_TIMER_MS));
  }

  private disarm(): void {
    if (this.timer !== null) this.deps.clearTimer(this.timer);
    this.timer = null;
  }

  private async due(): Promise<void> {
    const job = this.job;
    if (!job || this.starting) return;
    if (this.deps.now() - job.startAt > LATE_START_GRACE_MS) {
      job.state = "overdue";
      this.emitChange();
      return;
    }
    await this.start();
  }

  private async start(): Promise<void> {
    const job = this.get();
    if (!job) return;
    // Set before the readiness check, which waits on the machine: a cancel
    // or a second tick meanwhile must not slip in.
    this.starting = true;
    const reason = await this.deps.notReadyReason();
    if (reason) {
      this.starting = false;
      this.clear();
      this.deps.onOutcome({ kind: "skipped", job, reason });
      return;
    }
    try {
      await this.deps.runFile(job.remotePath, job.filesystem);
      this.starting = false;
      this.clear();
      this.deps.onOutcome({ kind: "started", job });
    } catch (err) {
      this.starting = false;
      this.clear();
      this.deps.onOutcome({ kind: "failed", job, reason: err instanceof Error ? err.message : String(err) });
    }
  }

  private clear(): void {
    this.disarm();
    this.job = null;
    this.deps.keepAwake(false);
    this.emitChange();
  }

  private emitChange(): void {
    this.deps.onChange(this.get());
  }
}

/** Requests come from the window, so each field is checked, not trusted. */
function validateRequest(request: ScheduleJobRequest, now: number): void {
  if (!request || typeof request !== "object") throw new Error("Invalid schedule request");
  const { name, remotePath, filesystem, startAt, previewPath } = request;
  if (typeof name !== "string" || !name) throw new Error("Invalid file name");
  if (typeof remotePath !== "string" || !remotePath) throw new Error("Invalid file path");
  if (typeof previewPath !== "string") throw new Error("Invalid preview path");
  if (filesystem !== "sd" && filesystem !== "fs") throw new Error("Invalid filesystem");
  if (typeof startAt !== "number" || !Number.isFinite(startAt)) throw new Error("Invalid start time");
  if (startAt <= now) throw new Error("The start time has already passed");
}
