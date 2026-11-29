import { describe, it, expect } from "vitest";
import { rotateCursor } from "./constants";

const svgOf = (cursor: string) => decodeURIComponent(cursor.slice(cursor.indexOf(",") + 1, cursor.indexOf('")')));

describe("rotateCursor", () => {
  it("draws a light arrow on a dark halo in the dark theme", () => {
    const svg = svgOf(rotateCursor("dark"));
    expect(svg).toContain("stroke='#e0e0e0' stroke-width='2'");
    expect(svg).toContain("stroke='#1a1e2e' stroke-width='4'");
  });

  it("draws a dark arrow on a white halo in the light theme", () => {
    const svg = svgOf(rotateCursor("light"));
    expect(svg).toContain("stroke='#1a1e2e' stroke-width='2'");
    expect(svg).toContain("stroke='#ffffff' stroke-width='4'");
  });

  it("is a centred custom cursor with a fallback", () => {
    expect(rotateCursor("light")).toMatch(/^url\("data:image\/svg\+xml,[^"]+"\) 12 12, ew-resize$/);
  });
});
