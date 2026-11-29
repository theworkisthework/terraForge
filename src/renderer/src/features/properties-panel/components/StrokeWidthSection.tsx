import { useId } from "react";
import { MAX_STROKE_WIDTH_MM, MIN_STROKE_WIDTH_MM } from "../../../../../types";
import { LengthInput } from "../../../components/ui";
import { useDisplayUnit } from "../../../hooks/useDisplayUnit";
import { mmToInputValue, unitLabel, type LengthUnit } from "../../../utils/units";

/** A width for a screen reader: "0.5 mm", "0.0197 in". */
function formatWidth(mm: number, unit: LengthUnit): string {
  return `${mmToInputValue(mm, unit)} ${unitLabel(unit)}`;
}

/** The slider's range, in mm. Typed widths may go beyond it, to the MIN/MAX limits. */
export const SLIDER_MIN_MM = 0.03; // the finest fine-liners
export const SLIDER_MAX_MM = 20;
export const SLIDER_STEPS = 1000;

/**
 * Slider position for a width. The scale is logarithmic, so fine pens get as
 * much travel as broad markers: each tenfold step in width is the same distance.
 */
export function widthToSlider(widthMM: number): number {
  const clamped = Math.max(SLIDER_MIN_MM, Math.min(SLIDER_MAX_MM, widthMM));
  return Math.round((Math.log(clamped / SLIDER_MIN_MM) / Math.log(SLIDER_MAX_MM / SLIDER_MIN_MM)) * SLIDER_STEPS);
}

/** Width for a slider position, rounded to a precision that suits its size. */
export function sliderToWidth(position: number): number {
  const raw = SLIDER_MIN_MM * Math.pow(SLIDER_MAX_MM / SLIDER_MIN_MM, position / SLIDER_STEPS);
  const step = raw < 1 ? 0.01 : raw < 10 ? 0.1 : 0.5;
  return Number((Math.round(raw / step) * step).toFixed(2));
}

/** A typed width, or null when it is outside the widths that can be set. */
function validWidth(value: number): number | null {
  return Number.isFinite(value) && value >= MIN_STROKE_WIDTH_MM && value <= MAX_STROKE_WIDTH_MM ? value : null;
}

interface StrokeWidthSectionProps {
  strokeWidthMM: number | undefined;
  defaultStrokeWidthMM: number;
  /** Preview as constant-width hairlines rather than at the pen's width. */
  hairline: boolean;
  onChangeStrokeWidth: (value: number) => void;
  onChangeHairline: (hairline: boolean) => void;
}

export function StrokeWidthSection({
  strokeWidthMM,
  defaultStrokeWidthMM,
  hairline,
  onChangeStrokeWidth,
  onChangeHairline,
}: StrokeWidthSectionProps) {
  const value = strokeWidthMM ?? defaultStrokeWidthMM;
  const unit = useDisplayUnit();
  const hairlineLabelId = useId();

  return (
    <div className="mt-2 pt-2 border-t border-border-ui/30">
      <span className="text-[10px] text-content-muted uppercase tracking-wider block mb-1.5">
        Stroke width
      </span>
      {/* Disabled, not hidden, in hairline mode: the preview ignores the
          width then, and hiding it would shift the rows below. */}
      <div className={`flex min-w-0 items-center gap-2 pr-1 ${hairline ? "opacity-50" : ""}`}>
        <input
          type="range"
          aria-label="Stroke width"
          aria-valuetext={formatWidth(value, unit)}
          min={0}
          max={SLIDER_STEPS}
          step={1}
          value={widthToSlider(value)}
          disabled={hairline}
          onChange={(e) => onChangeStrokeWidth(sliderToWidth(+e.target.value))}
          className="min-w-0 flex-1 accent-accent disabled:cursor-not-allowed"
        />
        {/* Out-of-range entries (such as the 0 on the way to typing 0.05)
            are ignored rather than clamped, so they never rewrite the field
            mid-edit. */}
        <LengthInput
          aria-label="Stroke width value"
          minMm={MIN_STROKE_WIDTH_MM}
          maxMm={MAX_STROKE_WIDTH_MM}
          stepMm={0.01}
          valueMm={value}
          disabled={hairline}
          onChangeMm={(mm) => {
            const next = validWidth(mm);
            if (next !== null) onChangeStrokeWidth(next);
          }}
          className="w-14 shrink-0 bg-app border border-border-ui rounded px-1.5 py-1 text-xs text-content focus:border-accent outline-none disabled:cursor-not-allowed"
        />
        <span className="w-6 shrink-0 text-right text-[10px] text-content-faint">
          {unitLabel(unit)}
        </span>
      </div>
      <div className="flex items-center gap-2 mt-2">
        <span
          id={hairlineLabelId}
          className="text-[10px] text-content-muted uppercase tracking-wider flex-1"
        >
          Hairline preview
        </span>
        <button
          className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors ${
            hairline ? "bg-accent" : "bg-secondary"
          }`}
          role="switch"
          aria-checked={hairline}
          aria-labelledby={hairlineLabelId}
          title="Draw thin lines of constant on-screen width instead of the pen's width, to check geometry on dense drawings"
          onClick={() => onChangeHairline(!hairline)}
        >
          <span
            className={`pointer-events-none inline-block h-3 w-3 rounded-full bg-white shadow transition-transform mt-0.5 ${
              hairline ? "translate-x-3.5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}
