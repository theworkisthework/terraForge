import { describe, expect, it, vi } from "vitest";
import { useAlignmentControlsModel } from "./useAlignmentControlsModel";

describe("useAlignmentControlsModel", () => {
  it("uses bed bounds when template alignment is disabled", () => {
    const onAlignX = vi.fn();
    const onAlignY = vi.fn();

    const model = useAlignmentControlsModel({
      objW: 20,
      objH: 10,
      bedW: 200,
      bedH: 100,
      pageW: 210,
      pageH: 297,
      marginMM: 20,
      canAlignToTemplate: true,
      templateAlignEnabled: false,
      templateAlignTarget: "page",
      onAlignX,
      onAlignY,
    });

    expect(model.leftTitle).toBe("Align left edge to bed left (X = 0)");
    expect(model.bottomTitle).toBe("Align bottom edge to bed bottom (Y = 0)");
    expect(model.targetControlDisabled).toBe(true);

    model.onAlignRight();
    model.onAlignTop();

    expect(onAlignX).toHaveBeenCalledWith(180);
    expect(onAlignY).toHaveBeenCalledWith(90);
  });

  it("uses template margin bounds when enabled", () => {
    const onAlignX = vi.fn();
    const onAlignY = vi.fn();

    const model = useAlignmentControlsModel({
      objW: 30,
      objH: 15,
      bedW: 200,
      bedH: 100,
      pageW: 210,
      pageH: 297,
      marginMM: 20,
      canAlignToTemplate: true,
      templateAlignEnabled: true,
      templateAlignTarget: "margin",
      onAlignX,
      onAlignY,
    });

    expect(model.leftTitle).toBe("Align left edge to margin left (X = 20)");
    expect(model.bottomTitle).toBe(
      "Align bottom edge to margin bottom (Y = 20 mm)",
    );
    expect(model.targetControlDisabled).toBe(false);

    model.onAlignCenterX();
    model.onAlignCenterY();

    expect(onAlignX).toHaveBeenCalledWith(90);
    expect(onAlignY).toHaveBeenCalledWith(141);
  });

  it("aligns top-origin vertical edges correctly", () => {
    const onAlignX = vi.fn();
    const onAlignY = vi.fn();

    const model = useAlignmentControlsModel({
      objW: 30,
      objH: 15,
      bedW: 220,
      bedH: 200,
      origin: "top-left",
      pageW: 210,
      pageH: 297,
      marginMM: 20,
      canAlignToTemplate: true,
      templateAlignEnabled: true,
      templateAlignTarget: "page",
      onAlignX,
      onAlignY,
    });

    model.onAlignTop();
    model.onAlignBottom();

    expect(onAlignY).toHaveBeenNthCalledWith(1, -15);
    expect(onAlignY).toHaveBeenNthCalledWith(2, 267);
  });

  it("aligns to a page centred on the bed for a centre origin", () => {
    const onAlignX = vi.fn();
    const onAlignY = vi.fn();

    // A5 portrait (148 × 210) on a 300 × 300 bed: page spans x 76–224 and,
    // top-down, y 45–255.
    const model = useAlignmentControlsModel({
      objW: 20,
      objH: 10,
      bedW: 300,
      bedH: 300,
      origin: "center",
      pageW: 148,
      pageH: 210,
      marginMM: 20,
      canAlignToTemplate: true,
      templateAlignEnabled: true,
      templateAlignTarget: "page",
      onAlignX,
      onAlignY,
    });

    model.onAlignLeft();
    model.onAlignRight();
    model.onAlignTop();
    model.onAlignBottom();
    model.onAlignCenterY();

    expect(onAlignX).toHaveBeenNthCalledWith(1, 76);
    expect(onAlignX).toHaveBeenNthCalledWith(2, 204);
    // Stored Y is one object-height above the visual top edge.
    expect(onAlignY).toHaveBeenNthCalledWith(1, 35);
    expect(onAlignY).toHaveBeenNthCalledWith(2, 235);
    expect(onAlignY).toHaveBeenNthCalledWith(3, 135);
  });

  it("uses the top-down frame for bed alignment on a centre origin", () => {
    const onAlignY = vi.fn();

    const model = useAlignmentControlsModel({
      objW: 20,
      objH: 10,
      bedW: 300,
      bedH: 200,
      origin: "center",
      pageW: 148,
      pageH: 210,
      marginMM: 20,
      canAlignToTemplate: true,
      templateAlignEnabled: false,
      templateAlignTarget: "page",
      onAlignX: vi.fn(),
      onAlignY,
    });

    model.onAlignTop();
    model.onAlignBottom();

    expect(onAlignY).toHaveBeenNthCalledWith(1, -10);
    expect(onAlignY).toHaveBeenNthCalledWith(2, 180);
  });

  it("aligns to a page against the right edge for right-hand origins", () => {
    const onAlignX = vi.fn();

    const model = useAlignmentControlsModel({
      objW: 30,
      objH: 15,
      bedW: 400,
      bedH: 300,
      origin: "bottom-right",
      pageW: 210,
      pageH: 297,
      marginMM: 20,
      canAlignToTemplate: true,
      templateAlignEnabled: true,
      templateAlignTarget: "margin",
      onAlignX,
      onAlignY: vi.fn(),
    });

    model.onAlignLeft();
    model.onAlignRight();

    expect(onAlignX).toHaveBeenNthCalledWith(1, 210);
    expect(onAlignX).toHaveBeenNthCalledWith(2, 350);
  });
});
