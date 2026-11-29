import { useEffect, useState } from "react";
import { Check, ChevronDown, CircleSlash2 } from "lucide-react";
import { Tooltip } from "../Tooltip";
import { Button } from "../ui";
import { formatPuckHeight, type ZeroZMode } from "../../features/machine/utils/puckZero";
import { useDisplayUnit } from "../../hooks/useDisplayUnit";
import { formatLengthWithUnit } from "../../utils/units";

interface ZeroZSplitButtonProps {
  /** The mode the button face acts on (already "paper" if no puck height). */
  mode: ZeroZMode;
  /** Usable puck height, or undefined when none is set. */
  puckHeightMM: number | undefined;
  disabled: boolean;
  /** Tooltip shown instead of the mode description when zeroing is unavailable. */
  disabledReason?: string;
  onZero: () => Promise<void>;
  onModeChange: (mode: ZeroZMode) => void;
}

/**
 * Zero Z as a split button: the wide part zeroes Z in the selected mode and
 * its face shows the Z value it will set ("0" on paper, the puck height on a
 * puck). The narrow part opens a menu to switch modes. With no puck height
 * set it is the plain Zero Z button.
 */
export function ZeroZSplitButton({
  mode,
  puckHeightMM,
  disabled,
  disabledReason,
  onZero,
  onModeChange,
}: ZeroZSplitButtonProps) {
  const [open, setOpen] = useState(false);
  const onPuck = mode === "puck" && puckHeightMM !== undefined;
  const unit = useDisplayUnit();
  const faceValue = onPuck ? formatPuckHeight(puckHeightMM, unit) : "0";
  const puckText = puckHeightMM === undefined ? "" : formatLengthWithUnit(puckHeightMM, unit);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const faceTooltip = disabled && disabledReason
    ? disabledReason
    : onPuck
      ? `Zero Z on puck: set current Z to ${puckText}, so the paper is Z0`
      : "Zero Z on paper: set current Z position as Z0";

  // No puck set up: the plain Zero Z button, with no menu to choose from.
  if (puckHeightMM === undefined) {
    return (
      <Tooltip
        text={
          disabled && disabledReason
            ? disabledReason
            : "Zero Z axis (set current Z position as Z0)"
        }
      >
        <Button
          variant="secondary"
          size="sm"
          aria-label="Zero Z"
          onClick={onZero}
          disabled={disabled}
        >
          <CircleSlash2 size={14} />
        </Button>
      </Tooltip>
    );
  }

  const choose = (next: ZeroZMode) => {
    onModeChange(next);
    setOpen(false);
  };

  const itemCls = (active: boolean) =>
    `flex w-full items-start gap-1.5 px-2 py-1 text-left text-xs transition-colors ${
      active
        ? "text-content bg-secondary"
        : "text-content-muted hover:text-content hover:bg-secondary/50"
    }`;

  return (
    <div className="relative flex">
      <Tooltip text={faceTooltip} className="flex">
        <Button
          variant="secondary"
          size="sm"
          aria-label={onPuck ? "Zero Z on puck" : "Zero Z"}
          onClick={onZero}
          disabled={disabled}
          // Fixed width: switching modes never shifts the pen buttons.
          className="w-14 rounded-r-none"
        >
          <CircleSlash2 size={14} />
          <span
            className={`text-[10px] tabular-nums truncate ${onPuck ? "text-accent" : ""}`}
          >
            {faceValue}
          </span>
        </Button>
      </Tooltip>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Zero Z options"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Choose where Zero Z zeroes: paper or puck"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className="px-1 rounded-l-none border-l border-border-ui"
      >
        <ChevronDown size={11} strokeWidth={2.5} />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            role="menu"
            aria-label="Zero Z mode"
            className="absolute top-full right-0 mt-1 bg-panel border border-border-ui rounded shadow-xl z-20 py-0.5 w-52"
          >
            <button
              role="menuitemradio"
              aria-checked={!onPuck}
              className={itemCls(!onPuck)}
              onClick={() => choose("paper")}
            >
              <Check size={12} className={`mt-0.5 shrink-0 ${onPuck ? "invisible" : ""}`} />
              <span>Zero on paper (Z0)</span>
            </button>
            <button
              role="menuitemradio"
              aria-checked={onPuck}
              className={itemCls(onPuck)}
              onClick={() => choose("puck")}
            >
              <Check size={12} className={`mt-0.5 shrink-0 ${onPuck ? "" : "invisible"}`} />
              <span>{`Zero on puck (${puckText})`}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
