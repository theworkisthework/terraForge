import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SLIDER_MAX_MM, SLIDER_MIN_MM, StrokeWidthSection, sliderToWidth, widthToSlider } from "./StrokeWidthSection";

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
    expect(slider).toHaveValue(String(widthToSlider(0.5)));
    expect(slider).toHaveAttribute("aria-valuetext", "0.5 mm");
    expect(screen.getByRole("spinbutton", { name: "Stroke width value" })).toHaveValue(0.5);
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
      target: { value: String(widthToSlider(2.4)) },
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

  describe("range", () => {
    const renderWith = (onChangeStrokeWidth: (value: number) => void, strokeWidthMM = 1) =>
      render(
        <StrokeWidthSection
          strokeWidthMM={strokeWidthMM}
          defaultStrokeWidthMM={0.5}
          hairline={false}
          onChangeHairline={() => {}}
          onChangeStrokeWidth={onChangeStrokeWidth}
        />,
      );
    const type = (value: string) =>
      fireEvent.change(screen.getByRole("spinbutton", { name: "Stroke width value" }), { target: { value } });

    it("accepts fine-liner and broad-marker widths when typed", () => {
      const onChange = vi.fn();
      renderWith(onChange);
      type("0.05");
      expect(onChange).toHaveBeenLastCalledWith(0.05);
      type("0.01");
      expect(onChange).toHaveBeenLastCalledWith(0.01);
      type("25");
      expect(onChange).toHaveBeenLastCalledWith(25);
      type("100");
      expect(onChange).toHaveBeenLastCalledWith(100);
    });

    it("ignores zero and widths outside the limits", () => {
      const onChange = vi.fn();
      renderWith(onChange);
      for (const value of ["0", "0.005", "-1", "101"]) type(value);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("reaches both ends of the slider range", () => {
      const onChange = vi.fn();
      renderWith(onChange);
      const slider = screen.getByRole("slider", { name: "Stroke width" });
      fireEvent.change(slider, { target: { value: "0" } });
      expect(onChange).toHaveBeenLastCalledWith(SLIDER_MIN_MM);
      fireEvent.change(slider, { target: { value: "1000" } });
      expect(onChange).toHaveBeenLastCalledWith(SLIDER_MAX_MM);
    });

    it("parks the slider at its end for a typed width beyond it", () => {
      renderWith(() => {}, 50);
      expect(screen.getByRole("slider", { name: "Stroke width" })).toHaveValue("1000");
      expect(screen.getByRole("spinbutton", { name: "Stroke width value" })).toHaveValue(50);
    });
  });

  it("maps slider positions logarithmically and round-trips common widths", () => {
    // Each tenfold step in width is the same slider distance.
    expect(widthToSlider(1) - widthToSlider(0.1)).toBe(widthToSlider(10) - widthToSlider(1));
    for (const width of [0.03, 0.05, 0.1, 0.3, 0.5, 0.8, 1, 2.4, 5, 10, 15, 20]) {
      expect(sliderToWidth(widthToSlider(width))).toBeCloseTo(width, 5);
    }
  });
});
