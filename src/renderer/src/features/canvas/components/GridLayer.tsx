/**
 * GridLayer - the bed grid: 10 mm lines with a major every 50 mm, or in
 * inches 1 in lines with a major every 6 in.
 */
import { MM_TO_PX, PAD } from "../constants";
import { useAppConfigStore } from "../../../store/appConfigStore";
import { MM_PER_INCH, type LengthUnit } from "../../../utils/units";

interface GridLayerProps {
  bedW: number;
  bedH: number;
  getBedY: (mm: number) => number;
}

/** Line spacing (mm) and how many lines apart the majors are. */
const GRID: Record<LengthUnit, { spacingMm: number; majorEvery: number }> = {
  mm: { spacingMm: 10, majorEvery: 5 },
  in: { spacingMm: MM_PER_INCH, majorEvery: 6 },
};

/** Each line's index (0, 1, 2…) up to a length (mm). */
function lineIndices(lengthMm: number, spacingMm: number): number[] {
  return Array.from({ length: Math.floor(lengthMm / spacingMm + 1e-9) + 1 }, (_, i) => i);
}

export function GridLayer({ bedW, bedH, getBedY }: GridLayerProps) {
  const unit = useAppConfigStore((s) => s.displayUnit);
  const { spacingMm, majorEvery } = GRID[unit];
  // Test ids name each line by its distance in the grid's unit.
  const step = unit === "in" ? 1 : spacingMm;
  return (
    <>
      {lineIndices(bedW, spacingMm).map((i) => (
        <line
          key={`vg-${i}`}
          data-testid={`grid-v-${i * step}`}
          x1={PAD + i * spacingMm * MM_TO_PX}
          y1={PAD}
          x2={PAD + i * spacingMm * MM_TO_PX}
          y2={PAD + bedH * MM_TO_PX}
          stroke="var(--tf-border)"
          strokeWidth={i % majorEvery === 0 ? 0.8 : 0.3}
          pointerEvents="none"
        />
      ))}
      {lineIndices(bedH, spacingMm).map((i) => (
        <line
          key={`hg-${i}`}
          data-testid={`grid-h-${i * step}`}
          x1={PAD}
          y1={getBedY(i * spacingMm)}
          x2={PAD + bedW * MM_TO_PX}
          y2={getBedY(i * spacingMm)}
          stroke="var(--tf-border)"
          strokeWidth={i % majorEvery === 0 ? 0.8 : 0.3}
          pointerEvents="none"
        />
      ))}
    </>
  );
}
