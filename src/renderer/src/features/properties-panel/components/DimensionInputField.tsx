import { LengthInput } from "../../../components/ui";
import { useDisplayUnit } from "../../../hooks/useDisplayUnit";
import { unitLabel } from "../../../utils/units";

interface DimensionInputFieldProps {
  /** The label without its unit: "W" becomes "W (mm)" or "W (in)". */
  label: string;
  /** The length in mm. */
  value: number;
  onChange: (mm: number) => void;
}

export function DimensionInputField({
  label,
  value,
  onChange,
}: DimensionInputFieldProps) {
  const unit = useDisplayUnit();
  return (
    <div className="flex-1 min-w-0 mb-2">
      <label className="block text-[10px] text-content-muted mb-0.5">
        {`${label} (${unitLabel(unit)})`}
      </label>
      <LengthInput
        valueMm={value}
        stepMm={0.5}
        minMm={0.001}
        onChangeMm={onChange}
        className="w-full bg-app border border-border-ui rounded px-2 py-1 text-xs text-content focus:border-accent outline-none"
      />
    </div>
  );
}
