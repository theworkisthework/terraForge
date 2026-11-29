import { Tooltip } from "../Tooltip";
import { Button } from "../ui";
import type { LengthUnit } from "../../utils/units";

/** The jog increments, in the display unit: decades in each. */
export const JOG_STEPS: Record<LengthUnit, readonly number[]> = {
  mm: [0.1, 1, 10, 100],
  in: [0.01, 0.1, 1, 10],
};

/** 1 mm, or 0.1 in. */
export const DEFAULT_JOG_STEP_INDEX = 1;

interface StepSelectorProps {
  unit: LengthUnit;
  /** Which of the unit's increments is selected. */
  index: number;
  onChange: (index: number) => void;
}

/**
 * A row of toggle buttons for selecting the jog increment (0.1 / 1 / 10 /
 * 100 mm, or 0.01 / 0.1 / 1 / 10 in). It is kept as a position in the row, so
 * switching units keeps the same size of move, near enough.
 */
export function StepSelector({ unit, index, onChange }: StepSelectorProps) {
  return (
    <div className="flex gap-1 mb-4">
      {JOG_STEPS[unit].map((s, i) => (
        <Tooltip
          key={s}
          text="Selected increment to move X, Y & Z by"
          className="flex-1"
        >
          <Button
            variant="toggle"
            selected={index === i}
            onClick={() => onChange(i)}
            className="w-full"
          >
            {s}
          </Button>
        </Tooltip>
      ))}
    </div>
  );
}
