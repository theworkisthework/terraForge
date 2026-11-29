import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PenCrosshairOverlay } from "@renderer/features/canvas/components/PenCrosshairOverlay";
import type { BedMesh } from "../../src/types";

function flatMesh(z: number): BedMesh {
  return {
    version: 1,
    name: `flat ${z}`,
    xPoints: 2,
    yPoints: 2,
    widthMM: 200,
    heightMM: 200,
    points: [
      { x: 0, y: 0, z },
      { x: 200, y: 0, z },
      { x: 0, y: 200, z },
      { x: 200, y: 200, z },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function renderAt(
  z: number,
  penUpCommand = "G0Z15",
  penDownCommand = "G0Z0",
  bedMesh?: BedMesh,
  bedMeshEnabled = true,
) {
  render(
    <PenCrosshairOverlay
      connected
      machineStatus={{
        raw: "<Idle|WPos:0,0,0>",
        mpos: { x: 0, y: 0, z },
        wpos: { x: 0, y: 0, z },
      }}
      containerW={800}
      vp={{ zoom: 1, panX: 0, panY: 0 }}
      isCenter={false}
      isRight={false}
      isBottom={false}
      bedW={200}
      bedH={200}
      machine={{ penUpCommand, penDownCommand, bedMesh, bedMeshEnabled }}
    />,
  );
  return screen.getByRole("img");
}

describe("PenCrosshairOverlay pen state", () => {
  it("shows a raised pen as the plain crosshair", () => {
    const marker = renderAt(15);
    expect(marker).toHaveAttribute("data-pen-state", "up");
    expect(marker).toHaveAccessibleName("Pen position: pen raised (commanded)");
    expect(marker.querySelector("circle[fill]")).toBeNull();
  });

  it("adds a filled centre dot when the pen is lowered", () => {
    const marker = renderAt(0);
    expect(marker).toHaveAttribute("data-pen-state", "down");
    expect(marker).toHaveAccessibleName("Pen position: pen lowered (commanded)");
    expect(marker.querySelector("circle[fill]")).not.toBeNull();
  });

  it("is neutral when the commands can't be told apart", () => {
    const marker = renderAt(0, "M63 P0", "M62 P0");
    expect(marker).toHaveAttribute("data-pen-state", "unknown");
    expect(marker.querySelector("circle[fill]")).toBeNull();
  });

  it("reads a pen lifted by the bed mesh as lowered", () => {
    const mesh = flatMesh(0.7);
    expect(renderAt(0.7, "G0Z15", "G0Z0", mesh)).toHaveAttribute("data-pen-state", "down");
  });

  it("ignores a bed mesh that is switched off", () => {
    const marker = renderAt(0.7, "G0Z15", "G0Z0", flatMesh(0.7), false);
    expect(marker).toHaveAttribute("data-pen-state", "up");
  });
});
