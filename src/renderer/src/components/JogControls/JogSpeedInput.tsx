import { Tooltip } from "../Tooltip";
import { LengthInput } from "../ui";
import { useDisplayUnit } from "../../hooks/useDisplayUnit";
import { rateLabel } from "../../utils/units";

interface JogSpeedInputProps {
  /** In mm/min. */
  feedrate: number;
  onChange: (value: number) => void;
}

/**
 * Numeric input for jog feedrate (mm/min, shown in the display unit), with a
 * tooltip explaining scope.
 */
export function JogSpeedInput({ feedrate, onChange }: JogSpeedInputProps) {
  const rate = rateLabel(useDisplayUnit());
  return (
    <div>
      <Tooltip text="Controls the speed of jog moves only (does not affect gcode speed settings).">
        <label className="text-xs text-content-faint block mb-1 cursor-help">
          {`Jog Speed (feedrate ${rate})`}
        </label>
      </Tooltip>
      <LengthInput
        valueMm={feedrate}
        minMm={100}
        maxMm={10000}
        stepMm={100}
        rate
        onChangeMm={onChange}
        className="w-full text-xs bg-app border border-border-ui rounded px-2 py-1 text-content"
      />
    </div>
  );
}
