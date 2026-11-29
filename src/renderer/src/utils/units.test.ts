import { describe, expect, it } from "vitest";
import {
  formatLength,
  formatLengthWithUnit,
  mmToInputValue,
  mmToUnit,
  rateLabel,
  stepForUnit,
  unitToMm,
} from "./units";

describe("units", () => {
  it("converts between mm and inches, and leaves mm alone", () => {
    expect(mmToUnit(25.4, "in")).toBe(1);
    expect(unitToMm(2, "in")).toBeCloseTo(50.8, 10);
    expect(mmToUnit(12.5, "mm")).toBe(12.5);
    expect(unitToMm(12.5, "mm")).toBe(12.5);
  });

  it("round-trips a typed inch value exactly enough to show it again", () => {
    expect(mmToInputValue(unitToMm(0.1235, "in"), "in")).toBe(0.1235);
  });

  it("rounds input values to 0.001 mm or 0.0001 in", () => {
    expect(mmToInputValue(1.23456, "mm")).toBe(1.235);
    expect(mmToInputValue(10, "in")).toBe(0.3937);
  });

  it("gives inches a round step near the mm one", () => {
    expect(stepForUnit(1, "mm")).toBe(1);
    expect(stepForUnit(0.1, "in")).toBe(0.005);
    expect(stepForUnit(1, "in")).toBe(0.05);
    expect(stepForUnit(10, "in")).toBe(0.5);
    expect(stepForUnit(100, "in")).toBe(5);
  });

  it("formats readouts with one more decimal in inches", () => {
    expect(formatLength(12.5, "mm")).toBe("12.50");
    expect(formatLength(12.5, "in")).toBe("0.492");
    expect(formatLength(3000, "in", 0)).toBe("118.1");
    expect(formatLengthWithUnit(3, "mm")).toBe("3.00 mm");
    expect(formatLengthWithUnit(25.4, "in")).toBe("1.000 in");
    expect(rateLabel("in")).toBe("in/min");
  });
});
