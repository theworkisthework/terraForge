import { useState, type InputHTMLAttributes } from "react";
import { useDisplayUnit } from "../../hooks/useDisplayUnit";
import { mmToInputValue, mmToUnit, stepForUnit, unitToMm } from "../../utils/units";

export interface LengthInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange" | "min" | "max" | "step"
> {
  /** The length in mm; undefined leaves the field empty. */
  valueMm: number | undefined;
  /** Called with each number typed, in mm. */
  onChangeMm: (mm: number) => void;
  /** Called when the field is emptied; without it, emptying sends nothing. */
  onClear?: () => void;
  minMm?: number;
  maxMm?: number;
  /** The spinner's step in mm; inches get the nearest round step. */
  stepMm?: number;
  /** A speed in mm/min rather than a length: shown to 0.1 (in/min, say). */
  rate?: boolean;
}

/**
 * A number field for a length stored in mm, shown and typed in the app's
 * display unit (Settings → Application).
 *
 * While a value is being typed the field keeps the text as typed, so a
 * conversion back from mm never rewrites it mid-edit ("0.50" stays "0.50",
 * five decimals of inches stay five). It keeps it while the stored value is
 * the one typed, or is unchanged because the parent ignored it (an
 * out-of-range step on the way to a valid number). The stored value shows
 * again once the field loses focus, or when it becomes something else
 * (clamped, say).
 */
export function LengthInput({
  valueMm,
  onChangeMm,
  onClear,
  minMm,
  maxMm,
  stepMm,
  rate = false,
  onBlur,
  ...rest
}: LengthInputProps) {
  const unit = useDisplayUnit();
  // The text being typed, the value (mm) it was sent as, and the value it
  // replaced.
  const [draft, setDraft] = useState<{ text: string; sent: number | undefined; was: number | undefined } | null>(null);

  const keepDraft = draft !== null && (valueMm === draft.sent || valueMm === draft.was);
  const shown = keepDraft ? draft.text : valueMm === undefined ? "" : String(mmToInputValue(valueMm, unit, rate));

  return (
    <input
      {...rest}
      type="number"
      value={shown}
      min={minMm === undefined ? undefined : mmToUnit(minMm, unit)}
      max={maxMm === undefined ? undefined : mmToUnit(maxMm, unit)}
      step={stepMm === undefined ? "any" : stepForUnit(stepMm, unit)}
      onChange={(e) => {
        const text = e.target.value;
        if (text === "") {
          setDraft({ text, sent: onClear ? undefined : valueMm, was: valueMm });
          onClear?.();
          return;
        }
        const n = e.target.valueAsNumber;
        if (!Number.isFinite(n)) return;
        const mm = unitToMm(n, unit);
        setDraft({ text, sent: mm, was: valueMm });
        onChangeMm(mm);
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
    />
  );
}
