import { describe, it, expect } from "vitest";
import {
  parsePenCommand,
  penStateFromStatus,
} from "../../../../src/renderer/src/features/canvas/utils/penState";

const at = (z: number, extra: { mz?: number; spindle?: number; x?: number } = {}) => ({
  mpos: { x: extra.x ?? 0, y: 0, z: extra.mz ?? z },
  wpos: { x: extra.x ?? 0, y: 0, z },
  spindleSpeed: extra.spindle,
});

describe("parsePenCommand", () => {
  it("reads the last Z, G53 and an M3 spindle speed, ignoring comments", () => {
    expect(parsePenCommand("G0Z15")).toEqual({ z: 15, machineZ: false, spindle: null });
    expect(parsePenCommand("G53 G0Z1 ; up")).toEqual({ z: 1, machineZ: true, spindle: null });
    expect(parsePenCommand("M3S1")).toEqual({ z: null, machineZ: false, spindle: 1 });
    expect(parsePenCommand("G0 Z3 (not Z9)\nG0 Z-2")).toEqual({ z: -2, machineZ: false, spindle: null });
  });

  it("ignores an S word without M3/M4", () => {
    expect(parsePenCommand("M5 S0").spindle).toBeNull();
    expect(parsePenCommand("M30 S1").spindle).toBeNull();
  });
});

describe("penStateFromStatus", () => {
  const servo = { penUpCommand: "G0Z15", penDownCommand: "G0Z0" };

  it("shows down only within 0.2mm of pen-down Z, up above that", () => {
    expect(penStateFromStatus(servo, at(15))).toBe("up");
    expect(penStateFromStatus(servo, at(0))).toBe("down");
    expect(penStateFromStatus(servo, at(0.2))).toBe("down");
    expect(penStateFromStatus(servo, at(0.3))).toBe("up");
    expect(penStateFromStatus(servo, at(5))).toBe("up");
    expect(penStateFromStatus(servo, at(-0.5))).toBe("down"); // past pen-down
  });

  it("works whichever way Z points", () => {
    const inverted = { penUpCommand: "G0 Z-5", penDownCommand: "G0 Z5" };
    expect(penStateFromStatus(inverted, at(-5))).toBe("up");
    expect(penStateFromStatus(inverted, at(4.7))).toBe("up");
    expect(penStateFromStatus(inverted, at(4.9))).toBe("down");
    expect(penStateFromStatus(inverted, at(6))).toBe("down");
  });

  it("caps the margin at half the up/down gap", () => {
    const short = { penUpCommand: "G0Z0.2", penDownCommand: "G0Z0" };
    expect(penStateFromStatus(short, at(0.2))).toBe("up");
    expect(penStateFromStatus(short, at(0.15))).toBe("up");
    expect(penStateFromStatus(short, at(0.1))).toBe("down");
  });

  it("compares G53 commands against machine Z", () => {
    const soft = { penUpCommand: "G53 G0Z1", penDownCommand: "G53 G0Z0" };
    // Work Z is offset by -10; only machine Z says the pen is down.
    expect(penStateFromStatus(soft, at(-10, { mz: 0 }))).toBe("down");
    expect(penStateFromStatus(soft, at(-9, { mz: 1 }))).toBe("up");
  });

  it("compares a mixed G53 / work-Z pair in one frame", () => {
    // Work offset Z = 10 (MPos − WPos). Up at machine Z 25 is work Z 15.
    const mixed = { penUpCommand: "G53 G0Z25", penDownCommand: "G0Z0" };
    expect(penStateFromStatus(mixed, at(0, { mz: 10 }))).toBe("down");
    expect(penStateFromStatus(mixed, at(2, { mz: 12 }))).toBe("up");
  });

  it("allows for the bed mesh lifting pen-down where the bed is high", () => {
    // Mesh rises 0.1mm per mm of X: +0.8mm at X=8.
    const mesh = (x: number) => x * 0.1;
    expect(penStateFromStatus(servo, at(0.8, { x: 8 }), mesh)).toBe("down");
    expect(penStateFromStatus(servo, at(1.0, { x: 8 }), mesh)).toBe("down");
    expect(penStateFromStatus(servo, at(1.1, { x: 8 }), mesh)).toBe("up");
    // Without the mesh the same height reads as raised.
    expect(penStateFromStatus(servo, at(0.8, { x: 8 }))).toBe("up");
    // A jog to plain pen-down Z still reads as down with the mesh on.
    expect(penStateFromStatus(servo, at(0, { x: 8 }), mesh)).toBe("down");
  });

  it("keeps plain pen-down as down where the mesh is low", () => {
    const mesh = () => -0.5;
    expect(penStateFromStatus(servo, at(-0.5), mesh)).toBe("down"); // meshed job
    expect(penStateFromStatus(servo, at(0), mesh)).toBe("down"); // jog / unmeshed file
    expect(penStateFromStatus(servo, at(0.3), mesh)).toBe("up");
  });

  it("applies the mesh the right way when Z is inverted", () => {
    const inverted = { penUpCommand: "G0 Z-5", penDownCommand: "G0 Z5" };
    // Lifting is towards -Z here, so a -0.6 offset is a lift.
    expect(penStateFromStatus(inverted, at(4.4), () => -0.6)).toBe("down");
    expect(penStateFromStatus(inverted, at(4.4), () => 0.6)).toBe("up");
  });

  it("reads M3 S solenoids from the reported spindle speed", () => {
    const solenoid = { penUpCommand: "M3S0", penDownCommand: "M3S1" };
    expect(penStateFromStatus(solenoid, at(0, { spindle: 1 }))).toBe("down");
    expect(penStateFromStatus(solenoid, at(0, { spindle: 0 }))).toBe("up");
    expect(penStateFromStatus(solenoid, at(0))).toBe("unknown"); // no FS: field
  });

  it("is unknown when the commands can't be told apart from the status", () => {
    const unknown = (penUpCommand: string, penDownCommand: string) =>
      penStateFromStatus({ penUpCommand, penDownCommand }, at(0, { spindle: 0 }));
    expect(unknown("G0Z0", "G0Z0")).toBe("unknown"); // same target
    expect(unknown("M5", "M3S1000")).toBe("unknown"); // M5 not trusted
    expect(unknown("M63 P0", "M62 P0")).toBe("unknown"); // digital output
    expect(unknown("$Macros/Run=0", "$Macros/Run=1")).toBe("unknown");
    expect(unknown("", "")).toBe("unknown");
  });

  it("is unknown without a status", () => {
    expect(penStateFromStatus(servo, null)).toBe("unknown");
  });
});
