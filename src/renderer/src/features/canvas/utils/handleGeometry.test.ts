import { describe, it, expect } from "vitest";
import { resizeCursor } from "./handleGeometry";

describe("resizeCursor", () => {
  it("gives the usual cursors on an unrotated box", () => {
    expect(resizeCursor("tl", 0)).toBe("nwse-resize");
    expect(resizeCursor("tr", 0)).toBe("nesw-resize");
    expect(resizeCursor("br", 0)).toBe("nwse-resize");
    expect(resizeCursor("bl", 0)).toBe("nesw-resize");
    expect(resizeCursor("t", 0)).toBe("ns-resize");
    expect(resizeCursor("r", 0)).toBe("ew-resize");
  });

  it("turns the cursors with a 90° box", () => {
    expect(resizeCursor("br", 90)).toBe("nesw-resize");
    expect(resizeCursor("tr", 90)).toBe("nwse-resize");
    expect(resizeCursor("r", 90)).toBe("ns-resize");
    expect(resizeCursor("t", 90)).toBe("ew-resize");
  });

  it("picks the nearest arrow for in-between and negative angles", () => {
    expect(resizeCursor("r", 40)).toBe("nwse-resize");
    expect(resizeCursor("r", -40)).toBe("nesw-resize");
    expect(resizeCursor("br", -90)).toBe("nesw-resize");
    expect(resizeCursor("br", 180)).toBe("nwse-resize");
    expect(resizeCursor("r", 400)).toBe("nwse-resize");
  });
});
