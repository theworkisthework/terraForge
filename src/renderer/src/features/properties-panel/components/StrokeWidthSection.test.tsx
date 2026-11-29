import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StrokeWidthSection } from "./StrokeWidthSection";

describe("StrokeWidthSection", () => {
  it("uses default stroke width when unset", () => {
    render(
      <StrokeWidthSection
        strokeWidthMM={undefined}
        defaultStrokeWidthMM={0.5}
        hairline={false}
        onChangeHairline={() => {}}
        onChangeStrokeWidth={() => {}}
      />,
    );

    const slider = screen.getByRole("slider", { name: "Stroke width" });
    expect(slider).toHaveValue("0.5");
  });

  it("forwards slider and number changes", () => {
    const onChangeStrokeWidth = vi.fn();

    render(
      <StrokeWidthSection
        strokeWidthMM={1}
        defaultStrokeWidthMM={0.5}
        hairline={false}
        onChangeHairline={() => {}}
        onChangeStrokeWidth={onChangeStrokeWidth}
      />,
    );

    fireEvent.change(screen.getByRole("slider", { name: "Stroke width" }), {
      target: { value: "2.4" },
    });
    expect(onChangeStrokeWidth).toHaveBeenCalledWith(2.4);

    fireEvent.change(
      screen.getByRole("spinbutton", { name: "Stroke width value" }),
      { target: { value: "3.1" } },
    );
    expect(onChangeStrokeWidth).toHaveBeenCalledWith(3.1);
  });

  it("toggles the hairline preview and disables the width while it is on", () => {
    const onChangeHairline = vi.fn();
    const { rerender } = render(
      <StrokeWidthSection
        strokeWidthMM={1}
        defaultStrokeWidthMM={0.5}
        hairline={false}
        onChangeStrokeWidth={() => {}}
        onChangeHairline={onChangeHairline}
      />,
    );

    const toggle = screen.getByRole("switch", { name: "Hairline preview" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("slider", { name: "Stroke width" })).toBeEnabled();
    fireEvent.click(toggle);
    expect(onChangeHairline).toHaveBeenCalledWith(true);

    rerender(
      <StrokeWidthSection
        strokeWidthMM={1}
        defaultStrokeWidthMM={0.5}
        hairline
        onChangeStrokeWidth={() => {}}
        onChangeHairline={onChangeHairline}
      />,
    );
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("slider", { name: "Stroke width" })).toBeDisabled();
    expect(screen.getByRole("spinbutton", { name: "Stroke width value" })).toBeDisabled();
    fireEvent.click(toggle);
    expect(onChangeHairline).toHaveBeenLastCalledWith(false);
  });
});
