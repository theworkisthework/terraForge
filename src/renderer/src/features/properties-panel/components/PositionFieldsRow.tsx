import { LengthField } from "./LengthField";

interface PositionFieldsRowProps {
  x: number;
  y: number;
  onChangeX: (value: number) => void;
  onChangeY: (value: number) => void;
}

export function PositionFieldsRow({
  x,
  y,
  onChangeX,
  onChangeY,
}: PositionFieldsRowProps) {
  return (
    <div className="grid grid-cols-2 gap-2 mb-0">
      <LengthField label="X" value={x} onChange={onChangeX} step={0.5} />
      <LengthField label="Y" value={y} onChange={onChangeY} step={0.5} />
    </div>
  );
}
