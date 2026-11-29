/**
 * The building blocks of the G-code options sections: a collapsible
 * section, a checkbox with a title and description, an override with its
 * value field, and a labelled number field.
 */
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { LengthInput } from "../../../components/ui";
import { useDisplayUnit } from "../../../hooks/useDisplayUnit";
import { mmToInputValue, rateLabel, unitLabel, type LengthUnit } from "../../../utils/units";

const FIELD_CLASS =
  "px-2 py-0.5 text-xs rounded bg-secondary border border-secondary-hover text-content focus:outline-none focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed";

/**
 * What a number field measures, when it is a length ("length", in mm) or a
 * speed ("rate", in mm/min). Such a field is shown and typed in the display
 * unit, and its `unit` text is what follows the unit ("travel" in
 * "mm travel"), if anything.
 */
export type Measure = "length" | "rate";

/** The unit text for a field: the display unit for a measure, plus `unit`. */
function unitText(measure: Measure | undefined, unit: string, displayUnit: LengthUnit): string {
  if (!measure) return unit;
  const base = measure === "rate" ? rateLabel(displayUnit) : unitLabel(displayUnit);
  return unit ? `${base} ${unit}` : base;
}

/** A value for reading in the display unit: speeds to 0.1, lengths as typed. */
function shownValue(value: number, measure: Measure | undefined, displayUnit: LengthUnit): number {
  if (!measure) return value;
  return mmToInputValue(value, displayUnit, measure === "rate");
}

/** The field itself: a length input for a measure, else a plain number. */
function NumberInput({
  measure,
  value,
  onChange,
  min,
  step,
  disabled,
  inputLabel,
  className,
}: {
  measure?: Measure;
  value: number;
  onChange: (value: string) => void;
  min: string;
  step: string;
  disabled: boolean;
  inputLabel: string;
  className: string;
}) {
  if (measure) {
    return (
      <LengthInput
        minMm={Number(min)}
        stepMm={Number(step)}
        valueMm={value}
        rate={measure === "rate"}
        onChangeMm={(mm) => onChange(String(mm))}
        disabled={disabled}
        aria-label={inputLabel}
        className={className}
      />
    );
  }
  return (
    <input
      type="number"
      min={min}
      step={step}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      aria-label={inputLabel}
      className={className}
    />
  );
}

/** A section with a collapsing header, or just its content when the dialog
 * shows sections as tabs (`showHeader` false). */
export function OptionSection({
  title,
  open,
  showHeader,
  onToggleOpen,
  children,
}: {
  title: string;
  open: boolean;
  showHeader: boolean;
  onToggleOpen: () => void;
  children: ReactNode;
}) {
  const content = <div className="flex flex-col gap-4 mt-2 mb-1">{children}</div>;
  if (!showHeader) return <div>{content}</div>;
  return (
    <div>
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex items-center gap-1.5 text-xs font-semibold text-content-faint hover:text-content uppercase tracking-wider transition-colors select-none w-full text-left py-1"
      >
        <ChevronDown
          size={13}
          className={`transition-transform duration-150 flex-shrink-0 ${open ? "rotate-0" : "-rotate-90"}`}
        />
        {title}
      </button>
      {open && content}
    </div>
  );
}

/** A checkbox titled `label`, with a line describing what it does.
 * `compact` uses the smaller type of an option nested under another (the
 * caller indents it); `disabled` greys it out in place rather than hiding
 * it, unless `dimmed` says otherwise (for an option inside a block that
 * already greys it). `labelAside` sits beside the label, `children` under
 * the description. */
export function CheckboxOption({
  label,
  checked,
  onChange,
  description,
  disabled = false,
  dimmed = disabled,
  compact = false,
  labelAside,
  children,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  description: ReactNode;
  disabled?: boolean;
  dimmed?: boolean;
  compact?: boolean;
  labelAside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <label
      className={`flex items-start select-none ${compact ? "gap-2" : "gap-3"} ${dimmed ? "opacity-40" : ""} ${disabled ? "" : "cursor-pointer"}`}
    >
      <input
        type="checkbox"
        aria-label={label}
        className="mt-0.5 accent-accent cursor-pointer"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
      />
      <div className="min-w-0">
        <div
          className={`text-content flex items-center flex-wrap gap-x-1.5 ${compact ? "text-xs" : "text-sm font-medium"}`}
        >
          {label}
          {labelAside}
        </div>
        <div className={`text-content-muted ${compact ? "text-[11px]" : "text-xs mt-0.5"}`}>{description}</div>
        {children}
      </div>
    </label>
  );
}

/** An override: a checkbox enabling a number field, beside the machine's
 * own value. */
export function OverrideField({
  label,
  checked,
  onToggle,
  description,
  inputLabel,
  value,
  onChange,
  min,
  step,
  unit,
  measure,
  machineDefault,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  description: ReactNode;
  inputLabel: string;
  value: number;
  onChange: (value: string) => void;
  min: string;
  step: string;
  unit: string;
  measure?: Measure;
  machineDefault: number;
}) {
  const displayUnit = useDisplayUnit();
  const text = unitText(measure, unit, displayUnit);
  return (
    <div className="flex flex-col gap-2">
      <CheckboxOption label={label} checked={checked} onChange={onToggle} description={description} />
      <div className="flex items-center gap-2 pl-6">
        <NumberInput
          measure={measure}
          min={min}
          step={step}
          value={value}
          onChange={onChange}
          disabled={!checked}
          inputLabel={inputLabel}
          className={`w-24 ${FIELD_CLASS}`}
        />
        <span className="text-xs text-content-muted">{text}</span>
        <span className="text-xs text-content-faint">
          Machine default: {shownValue(machineDefault, measure, displayUnit)} {text}
        </span>
      </div>
    </div>
  );
}

/** "Label [number] unit" on one line. */
export function NumberRow({
  label,
  inputLabel,
  value,
  onChange,
  disabled,
  min,
  step,
  unit,
  measure,
  width = "w-24",
}: {
  label: string;
  inputLabel: string;
  value: number;
  onChange: (value: string) => void;
  disabled: boolean;
  min: string;
  step: string;
  unit: string;
  measure?: Measure;
  width?: string;
}) {
  const displayUnit = useDisplayUnit();
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-content-muted whitespace-nowrap">{label}</span>
      <NumberInput
        measure={measure}
        min={min}
        step={step}
        value={value}
        onChange={onChange}
        disabled={disabled}
        inputLabel={inputLabel}
        className={`${width} ${FIELD_CLASS}`}
      />
      <span className="text-xs text-content-muted">{unitText(measure, unit, displayUnit)}</span>
    </div>
  );
}

/** A compact checkbox with its label beside it. */
export function SmallCheckbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        aria-label={label}
        className="accent-accent cursor-pointer"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
      />
      <span className="text-xs text-content">{label}</span>
    </label>
  );
}
