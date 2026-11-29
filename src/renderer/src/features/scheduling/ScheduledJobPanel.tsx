import { Clock, X } from "lucide-react";
import type { ScheduledJob } from "../../../../types";
import { Button } from "../../components/ui";
import { formatCountdown, formatStartTime } from "./scheduleTime";
import { useCountdownClock } from "./useCountdownClock";

/**
 * Stands in for the Start button while a job is scheduled: what will start,
 * when, a live countdown, and a way to cancel it. Two lines whatever the
 * state, so it fits where the Start row was and nothing around it moves.
 */
export function ScheduledJobPanel({ job }: { job: ScheduledJob }) {
  const now = useCountdownClock(true);
  const overdue = job.state === "overdue";

  return (
    <div
      role="status"
      aria-label="Scheduled job"
      className="flex items-center gap-2 rounded border border-dashed border-accent/60 bg-accent/5 pl-2 pr-1 py-1"
    >
      <Clock className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2.25} />
      <div className="flex-1 min-w-0 leading-tight">
        <div className="text-xs text-content truncate" title={job.name}>
          {job.name}
        </div>
        <div className="text-[10px] text-content-muted tabular-nums truncate">
          {overdue
            ? `Start missed · was due ${formatStartTime(job.startAt, now)}`
            : `Starts ${formatStartTime(job.startAt, now)} · in ${formatCountdown(job.startAt - now)}`}
        </div>
      </div>
      <Button
        variant="ghost-hover"
        size="icon-sm"
        aria-label="Cancel schedule"
        title="Cancel the scheduled start"
        onClick={() => void window.terraForge.scheduler.cancel()}
        icon={<X className="h-3.5 w-3.5" strokeWidth={2.25} />}
      />
    </div>
  );
}
