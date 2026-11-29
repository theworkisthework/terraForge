import { afterEach, describe, it, expect, vi } from "vitest";
import type { BitmapRendererNumberFieldSchema } from "../../../../../types";
import { fireEvent, render, screen } from "@testing-library/react";
import { useAppConfigStore } from "../../../store/appConfigStore";
import { RendererFieldControl } from "./RendererFieldControl";

/**
 * A collaborator reported a slider's right edge drawing off the panel. The
 * cause: a plain `flex-1` range input's automatic minimum size is its
 * intrinsic content width, which does not shrink in a narrow column —
 * exactly the failure StrokeWidthSection's own slider already works around
 * with `min-w-0`. jsdom does not lay out real pixels, so this pins the CSS
 * mechanism (min-w-0 on the row and the input) rather than measured overflow.
 */
describe("RendererFieldControl slider", () => {
  const field: BitmapRendererNumberFieldSchema = {
    type: "number",
    key: "amplitudeMM",
    label: "Wave height (mm)",
    ariaLabel: "Wave height",
    control: "slider",
    min: 0,
    max: 6,
    step: 0.1,
  };

  it("lets the slider shrink instead of overflowing its column", () => {
    render(<RendererFieldControl field={field} value={1.2} onChange={vi.fn()} />);

    const slider = screen.getByLabelText("Wave height");
    expect(slider).toHaveClass("min-w-0", "flex-1");
    expect(slider.parentElement).toHaveClass("min-w-0", "flex");
  });

  it("still lets the slider shrink with a preset button sharing the row", () => {
    render(
      <RendererFieldControl
        field={{ ...field, presets: [{ label: "Reset", delta: -1.2, icon: "rotate-ccw" }] }}
        value={1.2}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Wave height")).toHaveClass("min-w-0", "flex-1");
  });
});

describe("RendererFieldControl length field", () => {
  afterEach(() => useAppConfigStore.setState({ displayUnit: "mm" }));

  const field: BitmapRendererNumberFieldSchema = {
    type: "number",
    key: "spacingMM",
    label: "Spacing",
    length: true,
    min: 0.1,
    max: 50,
    step: 0.1,
  };

  it("adds the unit to the label and shows mm as is", () => {
    render(<RendererFieldControl field={field} value={2} onChange={vi.fn()} />);
    expect(screen.getByRole("spinbutton", { name: "Spacing (mm)" })).toHaveValue(2);
  });

  it("shows and takes inches, still sending mm, clamped to the field's range", () => {
    useAppConfigStore.setState({ displayUnit: "in" });
    const onChange = vi.fn();
    render(<RendererFieldControl field={field} value={25.4} onChange={onChange} />);
    const input = screen.getByRole("spinbutton", { name: "Spacing (in)" });
    expect(input).toHaveValue(1);
    fireEvent.change(input, { target: { value: "0.5" } });
    expect(onChange).toHaveBeenLastCalledWith(12.7);
    fireEvent.change(input, { target: { value: "3" } });
    expect(onChange).toHaveBeenLastCalledWith(50);
  });
});
