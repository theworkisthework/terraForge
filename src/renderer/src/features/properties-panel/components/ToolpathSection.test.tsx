import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToolpathSection } from "./ToolpathSection";
import { widthToSlider } from "./StrokeWidthSection";
import type { GcodeToolpath } from "../../../utils/gcodeParser";

function buildToolpath(patch: Partial<GcodeToolpath> = {}): GcodeToolpath {
  return {
    cutPaths: [],
    rapidPaths: new Float32Array(),
    bounds: { minX: 0, maxX: 20, minY: 0, maxY: 10 },
    lineCount: 123,
    fileSizeBytes: 2400,
    totalCutDistance: 120,
    totalRapidDistance: 30,
    feedrate: 600,
    ...patch,
  };
}

describe("ToolpathSection", () => {
  it("forwards toggle and clear actions", () => {
    const onToggleSelected = vi.fn();
    const onClear = vi.fn();

    render(
      <ToolpathSection
        toolpath={buildToolpath()}
        fileName="sample.gcode"
        selected
        visible
        colorized
        opacity={1}
        isJobActive={false}
        fallbackFeedrate={300}
        onToggleSelected={onToggleSelected}
        onSetVisible={() => {}}
        onSetColorized={() => {}}
        onSetOpacity={() => {}}
        penWidthMM={0.5}
        hairline={false}
        onSetPenWidthMM={() => {}}
        onSetHairline={() => {}}
        onClear={onClear}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Collapse toolpath details/i }),
    );
    expect(onToggleSelected).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Clear toolpath" }));
    expect(onClear).toHaveBeenCalledTimes(1);

    expect(screen.getByText("sample.gcode")).toBeDefined();
    expect(screen.getByText("Size")).toBeDefined();
    expect(screen.getByText("Lines")).toBeDefined();
    expect(screen.getByText("Est. duration")).toBeDefined();
  });

  it("hides feedrate row when feedrate is zero", () => {
    render(
      <ToolpathSection
        toolpath={buildToolpath({ feedrate: 0 })}
        fileName="nofeed.gcode"
        selected
        visible
        colorized
        opacity={1}
        isJobActive={false}
        fallbackFeedrate={300}
        onToggleSelected={() => {}}
        onSetVisible={() => {}}
        onSetColorized={() => {}}
        onSetOpacity={() => {}}
        penWidthMM={0.5}
        hairline={false}
        onSetPenWidthMM={() => {}}
        onSetHairline={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.queryByText("Feedrate")).toBeNull();
  });

  it("forwards visibility and opacity controls", () => {
    const onSetVisible = vi.fn();
    const onSetColorized = vi.fn();
    const onSetOpacity = vi.fn();

    render(
      <ToolpathSection
        toolpath={buildToolpath()}
        fileName="sample.gcode"
        selected
        visible
        colorized
        opacity={0.75}
        isJobActive={false}
        fallbackFeedrate={300}
        onToggleSelected={() => {}}
        onSetVisible={onSetVisible}
        onSetColorized={onSetColorized}
        onSetOpacity={onSetOpacity}
        penWidthMM={0.5}
        hairline={false}
        onSetPenWidthMM={() => {}}
        onSetHairline={() => {}}
        onClear={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Hide toolpath/i }));
    expect(onSetVisible).toHaveBeenCalledWith(false);

    fireEvent.change(screen.getByLabelText("Toolpath opacity"), {
      target: { value: "40" },
    });
    expect(onSetOpacity).toHaveBeenCalledWith(0.4);

    fireEvent.click(
      screen.getByRole("button", { name: /Disable colorized toolpath/i }),
    );
    expect(onSetColorized).toHaveBeenCalledWith(false);
  });

  it("shows a slashed palette when colorize is off, like the eye toggle", () => {
    const props = {
      toolpath: buildToolpath(),
      fileName: "sample.gcode",
      selected: false,
      visible: true,
      opacity: 1,
      isJobActive: false,
      fallbackFeedrate: 300,
      onToggleSelected: () => {},
      onSetVisible: () => {},
      onSetColorized: () => {},
      onSetOpacity: () => {},
      penWidthMM: 0.5,
      hairline: false,
      onSetPenWidthMM: () => {},
      onSetHairline: () => {},
      onClear: () => {},
    };
    const { rerender } = render(<ToolpathSection {...props} colorized />);
    expect(screen.queryByTestId("palette-off-icon")).toBeNull();

    rerender(<ToolpathSection {...props} colorized={false} />);
    const enable = screen.getByRole("button", {
      name: /Enable colorized toolpath/i,
    });
    expect(
      enable.querySelector('[data-testid="palette-off-icon"]'),
    ).not.toBeNull();
  });

  it("opens the G-code preview from the file icon without toggling the row", () => {
    const onToggleSelected = vi.fn();
    (window as unknown as { terraForge: unknown }).terraForge = {
      fs: { readFile: vi.fn().mockResolvedValue("G0 X1") },
    };

    render(
      <ToolpathSection
        toolpath={buildToolpath()}
        fileName="sample.gcode"
        source={{
          path: "/sample.gcode",
          name: "sample.gcode",
          source: "local",
        }}
        selected={false}
        visible
        colorized
        opacity={1}
        isJobActive={false}
        fallbackFeedrate={300}
        onToggleSelected={onToggleSelected}
        onSetVisible={() => {}}
        onSetColorized={() => {}}
        onSetOpacity={() => {}}
        penWidthMM={0.5}
        hairline={false}
        onSetPenWidthMM={() => {}}
        onSetHairline={() => {}}
        onClear={() => {}}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Preview G-code text" }),
    );
    expect(onToggleSelected).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("forwards pen width and hairline changes for the preview", () => {
    const onSetPenWidthMM = vi.fn();
    const onSetHairline = vi.fn();

    render(
      <ToolpathSection
        toolpath={buildToolpath()}
        fileName="sample.gcode"
        selected
        visible
        colorized
        opacity={1}
        penWidthMM={0.8}
        hairline={false}
        isJobActive={false}
        fallbackFeedrate={300}
        onToggleSelected={() => {}}
        onSetVisible={() => {}}
        onSetColorized={() => {}}
        onSetOpacity={() => {}}
        onSetPenWidthMM={onSetPenWidthMM}
        onSetHairline={onSetHairline}
        onClear={() => {}}
      />,
    );

    const width = screen.getByRole("slider", { name: "Toolpath pen width" });
    expect(width).toHaveValue(String(widthToSlider(0.8)));
    expect(width).toHaveAttribute("aria-valuetext", "0.8 mm");
    expect(screen.getByText("0.8mm")).toBeDefined();
    fireEvent.change(width, { target: { value: String(widthToSlider(2)) } });
    expect(onSetPenWidthMM).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("switch", { name: "Hairline" }));
    expect(onSetHairline).toHaveBeenCalledWith(true);
  });

  it("disables the width slider while the hairline preview is on", () => {
    render(
      <ToolpathSection
        toolpath={buildToolpath()}
        fileName="sample.gcode"
        selected
        visible
        colorized
        opacity={1}
        penWidthMM={0.8}
        hairline
        isJobActive={false}
        fallbackFeedrate={300}
        onToggleSelected={() => {}}
        onSetVisible={() => {}}
        onSetColorized={() => {}}
        onSetOpacity={() => {}}
        onSetPenWidthMM={() => {}}
        onSetHairline={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.getByRole("slider", { name: "Toolpath pen width" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Hairline" })).toHaveAttribute("aria-checked", "true");
  });
});
