import { LengthInput } from "../../../components/ui";
import { useDisplayUnit } from "../../../hooks/useDisplayUnit";
import { unitLabel } from "../../../utils/units";

interface LengthFieldProps {
  /** The label without its unit: "X" becomes "X (mm)" or "X (in)". */
  label: string;
  /** The length in mm. */
  value: number;
  onChange: (mm: number) => void;
  /** In mm. */
  step?: number;
  /** In mm. */
  min?: number;
  disabled?: boolean;
}

/** NumberField for a length: stored in mm, shown in the display unit. */
export function LengthField({ label, value, onChange, step = 1, min, disabled = false }: LengthFieldProps) {
  const fullLabel = `${label} (${unitLabel(useDisplayUnit())})`;
  const inputId = `numfield-${fullLabel
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()}`;

  return (
    <div className="mb-2">
      <label htmlFor={inputId} className="block text-[10px] text-content-muted mb-0.5">
        {fullLabel}
      </label>
      <LengthInput
        id={inputId}
        valueMm={value}
        onChangeMm={onChange}
        stepMm={step}
        minMm={min}
        disabled={disabled}
        className="w-full bg-app border border-border-ui rounded px-2 py-1 text-xs text-content focus:border-accent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  );
}
