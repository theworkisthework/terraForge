import { describe, it, expect, beforeEach } from "vitest";
import {
  formatPuckHeight,
  loadZeroZMode,
  penUpDirection,
  saveZeroZMode,
  usablePuckHeight,
  zeroZCommand,
} from "./puckZero";

describe("zeroZCommand", () => {
  const zUp = { penUpCommand: "G0Z15", penDownCommand: "G0Z0" };
  const zDown = { penUpCommand: "G0Z-15", penDownCommand: "G0Z0" };

  it("zeroes on paper at Z0", () => {
    expect(zeroZCommand("paper", 3, zUp)).toBe("G10 L20 P1 Z0");
  });

  it("sets the current Z to the puck height when pen-up is +Z", () => {
    expect(zeroZCommand("puck", 3, zUp)).toBe("G10 L20 P1 Z3.000");
  });

  it("negates the puck height when pen-up is -Z", () => {
    expect(zeroZCommand("puck", 2.5, zDown)).toBe("G10 L20 P1 Z-2.500");
  });

  it("follows the pen commands, not the jog invert setting (#209)", () => {
    expect(zeroZCommand("puck", 3, { ...zUp, invertZJogControls: true })).toBe(
      "G10 L20 P1 Z3.000",
    );
    expect(zeroZCommand("puck", 3, { ...zDown, invertZJogControls: false })).toBe(
      "G10 L20 P1 Z-3.000",
    );
  });

  it("falls back to the jog invert setting when the commands can't tell", () => {
    expect(zeroZCommand("puck", 3, { invertZJogControls: false })).toBe("G10 L20 P1 Z3.000");
    expect(zeroZCommand("puck", 3, { invertZJogControls: true })).toBe("G10 L20 P1 Z-3.000");
    expect(
      zeroZCommand("puck", 3, {
        penUpCommand: "G0Z5",
        penDownCommand: "G0Z5",
        invertZJogControls: true,
      }),
    ).toBe("G10 L20 P1 Z-3.000");
  });

  it("falls back to Z0 when puck mode has no usable height", () => {
    expect(zeroZCommand("puck", undefined, zUp)).toBe("G10 L20 P1 Z0");
    expect(zeroZCommand("puck", 0, zUp)).toBe("G10 L20 P1 Z0");
    expect(zeroZCommand("puck", Number.NaN, zDown)).toBe("G10 L20 P1 Z0");
  });
});

describe("penUpDirection", () => {
  it("reads the direction from the pen command Z words", () => {
    expect(penUpDirection("G0Z15", "G0Z0")).toBe(1);
    expect(penUpDirection("G0 Z-10 ; up", "G0 Z0")).toBe(-1);
    expect(penUpDirection("G53 G0Z1", "G53 G0Z0")).toBe(1);
  });

  it("is undefined when the commands can't tell", () => {
    expect(penUpDirection("M3S0", "M3S1")).toBeUndefined();
    expect(penUpDirection("G0Z0", "G0Z0")).toBeUndefined();
    expect(penUpDirection("G53 G0Z1", "G0Z0")).toBeUndefined();
    expect(penUpDirection(undefined, "G0Z0")).toBeUndefined();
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
