import { useEffect, useState } from "react";
import { Button } from "../../components/ui";
import { useModalFocus } from "../../hooks/useModalFocus";
import { formatCountdown, formatStartTime, nextOccurrence, parseTimeOfDay } from "./scheduleTime";

type Mode = "at" | "in";

const inputCls =
  "px-2 py-1 text-sm bg-panel border border-border-ui rounded text-content tabular-nums " +
  "focus:outline-none focus:border-accent transition-colors";

/** The start time the form describes, or null while it describes none. */
function resolveStart(mode: Mode, time: string, hours: string, minutes: string, now: number): number | null {
  if (mode === "at") {
    const parsed = parseTimeOfDay(time);
    return parsed ? nextOccurrence(parsed.hours, parsed.minutes, now) : null;
  }
  const h = hours === "" ? 0 : Number(hours);
  const m = minutes === "" ? 0 : Number(minutes);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0) return null;
  const delayMs = (h * 60 + m) * 60_000;
  return delayMs > 0 ? now + delayMs : null;
}

/** "14:30" an hour from now, rounded up to the next quarter hour. */
function defaultTime(now: number): string {
  const d = new Date(now + 60 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Asks when a job should start: at a time of day (the next time the clock
 * reads it), or after a delay. Confirms with the epoch-ms start time.
 */
export function ScheduleJobDialog({
  fileName,
  onSchedule,
  onCancel,
}: {
  fileName: string;
  onSchedule: (startAt: number) => void;
  onCancel: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [mode, setMode] = useState<Mode>("at");
  const [time, setTime] = useState(() => defaultTime(Date.now()));
  const [hours, setHours] = useState("1");
  const [minutes, setMinutes] = useState("0");

  // The summary counts down while the dialog is open.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const startAt = resolveStart(mode, time, hours, minutes, now);
  const submit = () => {
    // Read the clock again: "in 2h" means two hours from the click.
    const at = resolveStart(mode, time, hours, minutes, Date.now());
    if (at !== null) onSchedule(at);
  };

  const { ref, onKeyDown } = useModalFocus<HTMLDivElement>({ onEscape: onCancel, onEnter: submit });

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-job-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      onKeyDown={onKeyDown}
      tabIndex={-1}
    >
      <div className="bg-panel border border-border-ui rounded-lg shadow-2xl w-[320px] p-5 flex flex-col gap-4">
        <div>
          <h2 id="schedule-job-title" className="text-content font-semibold text-base tracking-wide">
            Schedule Job
          </h2>
          <p className="text-xs text-content-muted truncate mt-1" title={fileName}>
            {fileName}
          </p>
        </div>

        <div role="radiogroup" aria-label="When to start" className="flex flex-col gap-3 text-sm text-content">
          <label className="flex items-center gap-2">
            <input type="radio" name="schedule-mode" checked={mode === "at"} onChange={() => setMode("at")} />
            <span className="w-8">At</span>
            <input
              type="time"
              aria-label="Start time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              onFocus={() => setMode("at")}
              className={inputCls}
              data-autofocus
            />
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="schedule-mode" checked={mode === "in"} onChange={() => setMode("in")} />
            <span className="w-8">In</span>
            <input
              type="number"
              aria-label="Hours"
              min={0}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              onFocus={() => setMode("in")}
              className={`${inputCls} w-14`}
            />
            <span className="text-content-muted">h</span>
            <input
              type="number"
              aria-label="Minutes"
              min={0}
              max={59}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              onFocus={() => setMode("in")}
              className={`${inputCls} w-14`}
            />
            <span className="text-content-muted">m</span>
          </label>
        </div>

        {/* Always one line, so a valid and an invalid entry take the same space. */}
        <p className="text-xs text-content-muted min-h-[1rem]" aria-live="polite">
          {startAt !== null
            ? `Starts ${formatStartTime(startAt, now)} (in ${formatCountdown(startAt - now)})`
            : "Enter a time to start"}
        </p>

        <p className="text-[11px] text-content-faint leading-relaxed">
          terraForge must stay open and connected, and the machine Idle, at the scheduled start time. Shutting down or
          sleeping your computer, or closing terraForge, will result in the job not starting as scheduled.
        </p>

        <div className="flex gap-2 justify-end">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={startAt === null}>
            Schedule
          </Button>
        </div>
      </div>
    </div>
  );
}
