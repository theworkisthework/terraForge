import { describe, it, expect, beforeEach } from "vitest";
import {
  formatPuckHeight,
  loadZeroZMode,
  saveZeroZMode,
  usablePuckHeight,
  zeroZCommand,
} from "./puckZero";

describe("zeroZCommand", () => {
  it("zeroes on paper at Z0", () => {
    expect(zeroZCommand("paper", 3, false)).toBe("G10 L20 P1 Z0");
  });

  it("sets the current Z to the puck height on a puck", () => {
    expect(zeroZCommand("puck", 3, false)).toBe("G10 L20 P1 Z3.000");
  });

  it("negates the puck height when the Z axis is inverted", () => {
    expect(zeroZCommand("puck", 2.5, true)).toBe("G10 L20 P1 Z-2.500");
  });

  it("falls back to Z0 when puck mode has no usable height", () => {
    expect(zeroZCommand("puck", undefined, false)).toBe("G10 L20 P1 Z0");
    expect(zeroZCommand("puck", 0, false)).toBe("G10 L20 P1 Z0");
    expect(zeroZCommand("puck", Number.NaN, true)).toBe("G10 L20 P1 Z0");
  });
});

describe("puck height helpers", () => {
  it("accepts only finite heights above zero", () => {
    expect(usablePuckHeight(3)).toBe(3);
    expect(usablePuckHeight(0)).toBeUndefined();
    expect(usablePuckHeight(-1)).toBeUndefined();
    expect(usablePuckHeight(undefined)).toBeUndefined();
  });

  it("formats with up to two decimals and no trailing zeros", () => {
    expect(formatPuckHeight(3)).toBe("3");
    expect(formatPuckHeight(2.5)).toBe("2.5");
    expect(formatPuckHeight(1.256)).toBe("1.26");
  });
});

describe("zero Z mode storage", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to paper and remembers the mode per machine", () => {
    expect(loadZeroZMode("a")).toBe("paper");
    saveZeroZMode("a", "puck");
    expect(loadZeroZMode("a")).toBe("puck");
    expect(loadZeroZMode("b")).toBe("paper");
    expect(loadZeroZMode(undefined)).toBe("paper");
  });
});
