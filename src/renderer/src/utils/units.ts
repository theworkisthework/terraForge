/**
 * Display units for lengths. terraForge stores every length, and writes all
 * G-code, in millimetres; inches exist only at the edges, where a person reads
 * or types a value. Convert there and nowhere else.
 */

export type LengthUnit = "mm" | "in";

export const MM_PER_INCH = 25.4;

/** Decimal places a typed or shown length keeps: 0.001 mm, or 0.0001 in
 * (2.5 µm, finer than any plotter moves). */
const INPUT_DECIMALS: Record<LengthUnit, number> = { mm: 3, in: 4 };

export function mmToUnit(mm: number, unit: LengthUnit): number {
  return unit === "in" ? mm / MM_PER_INCH : mm;
}

export function unitToMm(value: number, unit: LengthUnit): number {
  return unit === "in" ? value * MM_PER_INCH : value;
}

/** Decimal places a speed (mm/min or in/min) keeps: feed rates need no finer. */
const RATE_DECIMALS: Record<LengthUnit, number> = { mm: 1, in: 1 };

/** A length in millimetres (or a speed in mm/min, with `rate`) as the number
 * an input shows in `unit`. */
export function mmToInputValue(mm: number, unit: LengthUnit, rate = false): number {
  const factor = 10 ** (rate ? RATE_DECIMALS : INPUT_DECIMALS)[unit];
  return Math.round(mmToUnit(mm, unit) * factor) / factor;
}

/**
 * An input's step (or a slider's increment) in `unit`, for one given in mm:
 * the nearest of 1, 2 or 5 times a power of ten, so the spinner moves in round
 * numbers (1 mm becomes 0.05 in, 10 mm becomes 0.5 in).
 */
export function stepForUnit(stepMm: number, unit: LengthUnit): number {
  if (unit === "mm") return stepMm;
  const target = stepMm / MM_PER_INCH;
  const exponent = Math.floor(Math.log10(target));
  const candidates = [1, 2, 5, 10].map((m) => m * 10 ** exponent);
  const nearest = candidates.reduce((best, c) =>
    Math.abs(Math.log(c / target)) < Math.abs(Math.log(best / target)) ? c : best,
  );
  return Number(nearest.toPrecision(1));
}

/** The short label for a unit: "mm" or "in". */
export function unitLabel(unit: LengthUnit): string {
  return unit;
}

/** The label for a speed in `unit`: "mm/min" or "in/min". */
export function rateLabel(unit: LengthUnit): string {
  return `${unit}/min`;
}

/**
 * A length for reading, such as a coordinate readout: `mmDecimals` places in
 * mm, one more in inches (an inch digit is 25 times coarser than a mm one).
 */
export function formatLength(mm: number, unit: LengthUnit, mmDecimals = 2): string {
  return mmToUnit(mm, unit).toFixed(unit === "in" ? mmDecimals + 1 : mmDecimals);
}

/** A length for reading, with its unit: "12.50 mm", "0.492 in". */
export function formatLengthWithUnit(mm: number, unit: LengthUnit, mmDecimals = 2): string {
  return `${formatLength(mm, unit, mmDecimals)} ${unitLabel(unit)}`;
}
