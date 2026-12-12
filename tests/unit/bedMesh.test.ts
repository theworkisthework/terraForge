import { describe, expect, it } from "vitest";
import {
  bedMeshOriginShift,
  createBedMeshPoints,
  interpolateBedMesh,
  isValidBedMesh,
  supportsBedMeshZCompensation,
} from "../../src/types/bedMesh";
import type { BedMesh } from "../../src/types";
import { createMachineConfig } from "../helpers/factories";

const mesh: BedMesh = {
  version: 1,
  name: "test",
  xPoints: 2,
  yPoints: 2,
  widthMM: 10,
  heightMM: 10,
  createdAt: "",
  points: [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 2 },
    { x: 0, y: 10, z: 4 },
    { x: 10, y: 10, z: 6 },
  ],
};

describe("interpolateBedMesh", () => {
  it("bilinearly interpolates between four calibration points", () => {
    expect(interpolateBedMesh(mesh, 5, 5)).toBe(3);
  });

  describe("supportsBedMeshZCompensation", () => {
    it("requires a Z move in both pen commands, ignoring comments", () => {
      expect(supportsBedMeshZCompensation(createMachineConfig({
        penUpCommand: "G0Z15 ; Z is configured",
        penDownCommand: "G0Z0",
      }))).toBe(true);
      expect(supportsBedMeshZCompensation(createMachineConfig({
        penType: "servo",
        penUpCommand: "M3 S0",
        penDownCommand: "M3 S100",
      }))).toBe(false);
      expect(supportsBedMeshZCompensation(createMachineConfig({
        penUpCommand: "G0Z15",
        penDownCommand: "M3 S100 (Z0)",
      }))).toBe(false);
    });
  });

  it("clamps coordinates outside the calibrated bed", () => {
    expect(interpolateBedMesh(mesh, -5, 20)).toBe(4);
  });

  it("returns the exact value at the maximum boundary", () => {
    expect(interpolateBedMesh(mesh, 10, 10)).toBe(6);
  });

  it("uses explicit mesh bounds for centered coordinates", () => {
    const centered = { ...mesh, xMinMM: -5, yMinMM: -5 };
    expect(interpolateBedMesh(centered, -5, -5)).toBe(0);
    expect(interpolateBedMesh(centered, 0, 0)).toBe(3);
    expect(interpolateBedMesh(centered, 5, 5)).toBe(6);
    expect(createBedMeshPoints(2, 2, 10, 10, -5, -5)[0]).toEqual({ x: -5, y: -5, z: 0 });
  });

  it("rejects invalid dimensions and point counts", () => {
    expect(isValidBedMesh({ ...mesh, widthMM: 0 })).toBe(false);
    expect(interpolateBedMesh({ ...mesh, widthMM: 0 }, 5, 5)).toBeNull();
    expect(interpolateBedMesh({ ...mesh, points: mesh.points.slice(0, 3) }, 5, 5)).toBeNull();
    expect(isValidBedMesh({ ...mesh, xPoints: 33 })).toBe(false);
    expect(isValidBedMesh({ ...mesh, heightMM: 0 })).toBe(false);
    expect(() => createBedMeshPoints(2.5, 2, 10, 10)).toThrow(RangeError);
  });

  it("rejects non-finite point values", () => {
    expect(isValidBedMesh({
      ...mesh,
      points: [{ ...mesh.points[0], z: Number.NaN }, ...mesh.points.slice(1)],
    })).toBe(false);
  });
});

describe("bedMeshOriginShift", () => {
  const calibrated: BedMesh = { ...mesh, workOffsetMM: { x: -300, y: -200 } };

  it("is null while X0 Y0 is where the mesh was calibrated, give or take 1 mm", () => {
    expect(bedMeshOriginShift(calibrated, { x: -300, y: -200 })).toBeNull();
    expect(bedMeshOriginShift(calibrated, { x: -299.5, y: -200.8 })).toBeNull();
  });

  it("gives how far X0 Y0 has moved", () => {
    expect(bedMeshOriginShift(calibrated, { x: -200, y: -150 })).toEqual({ dx: 100, dy: 50 });
  });

  it("is null when it can't be told", () => {
    expect(bedMeshOriginShift(mesh, { x: 50, y: 50 })).toBeNull();
    expect(bedMeshOriginShift(calibrated, undefined)).toBeNull();
    expect(bedMeshOriginShift(null, { x: 0, y: 0 })).toBeNull();
  });

  it("rejects a mesh with an unusable work offset", () => {
    expect(isValidBedMesh(calibrated)).toBe(true);
    expect(isValidBedMesh({ ...mesh, workOffsetMM: { x: Number.NaN, y: 0 } })).toBe(false);
  });
});

