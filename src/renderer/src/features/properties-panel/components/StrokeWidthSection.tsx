import { useId } from "react";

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
          min={0}
          max={10}
          step={0.1}
          value={value}
          disabled={hairline}
          onChange={(e) => onChangeStrokeWidth(Math.max(0, +e.target.value))}
          className="min-w-0 flex-1 accent-accent disabled:cursor-not-allowed"
        />
        <input
          type="number"
          aria-label="Stroke width value"
          min={0}
          max={10}
          step={0.1}
          value={Math.round(value * 1000) / 1000}
          disabled={hairline}
          onChange={(e) => {
            const next = e.target.valueAsNumber;
            if (Number.isFinite(next) && next >= 0) {
              onChangeStrokeWidth(Math.max(0, next));
            }
          }}
          className="w-14 shrink-0 bg-app border border-border-ui rounded px-1.5 py-1 text-xs text-content focus:border-accent outline-none disabled:cursor-not-allowed"
        />
        <span className="w-6 shrink-0 text-right text-[10px] text-content-faint">
          mm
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
