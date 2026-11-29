import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { LengthInput } from "./LengthInput";
import { useAppConfigStore } from "../../store/appConfigStore";

afterEach(() => useAppConfigStore.setState({ displayUnit: "mm" }));

/** A LengthInput whose parent stores what it is sent, through `accept`. */
function Harness({ initial, accept = (mm) => mm }: { initial: number; accept?: (mm: number, prev: number) => number }) {
  const [mm, setMm] = useState(initial);
  return (
    <>
      <LengthInput aria-label="Length" valueMm={mm} onChangeMm={(next) => setMm((prev) => accept(next, prev))} />
      <output data-testid="stored">{mm}</output>
    </>
  );
}

const field = () => screen.getByRole("spinbutton", { name: "Length" }) as HTMLInputElement;
const stored = () => Number(screen.getByTestId("stored").textContent);

describe("LengthInput", () => {
  it("shows and takes millimetres by default", () => {
    render(<Harness initial={12.5} />);
    expect(field().value).toBe("12.5");
    fireEvent.change(field(), { target: { value: "20" } });
    expect(stored()).toBe(20);
  });

  it("shows inches and stores what is typed as mm", () => {
    useAppConfigStore.setState({ displayUnit: "in" });
    render(<Harness initial={25.4} />);
    expect(field().value).toBe("1");
    fireEvent.change(field(), { target: { value: "2.5" } });
    expect(stored()).toBeCloseTo(63.5, 10);
  });

  it("keeps the text as typed instead of rewriting it from mm", () => {
    useAppConfigStore.setState({ displayUnit: "in" });
    render(<Harness initial={0} />);
    fireEvent.change(field(), { target: { value: "0.50" } });
    expect(field().value).toBe("0.50");
    fireEvent.blur(field());
    expect(field().value).toBe("0.5");
  });

  it("keeps a value the parent ignored, so typing can carry on", () => {
    // As the stroke width does: out-of-range steps on the way are dropped.
    render(<Harness initial={0.5} accept={(mm, prev) => (mm > 0 ? mm : prev)} />);
    fireEvent.change(field(), { target: { value: "0" } });
    expect(field().value).toBe("0");
    expect(stored()).toBe(0.5);
    fireEvent.change(field(), { target: { value: "0.05" } });
    expect(stored()).toBe(0.05);
  });

  it("shows the stored value when the parent changes what was typed", () => {
    render(<Harness initial={10} accept={(mm) => Math.min(mm, 100)} />);
    fireEvent.change(field(), { target: { value: "150" } });
    expect(field().value).toBe("100");
  });

  it("converts min, max and step to the display unit", () => {
    useAppConfigStore.setState({ displayUnit: "in" });
    render(<LengthInput aria-label="Length" valueMm={10} onChangeMm={vi.fn()} minMm={0} maxMm={254} stepMm={1} />);
    expect(field().min).toBe("0");
    expect(field().max).toBe("10");
    expect(field().step).toBe("0.05");
  });

  it("sends nothing when emptied, unless it can be cleared", () => {
    const onChangeMm = vi.fn();
    const onClear = vi.fn();
    const { unmount } = render(<LengthInput aria-label="Length" valueMm={3} onChangeMm={onChangeMm} />);
    fireEvent.change(field(), { target: { value: "" } });
    expect(onChangeMm).not.toHaveBeenCalled();
    unmount();

    render(<LengthInput aria-label="Length" valueMm={3} onChangeMm={onChangeMm} onClear={onClear} />);
    fireEvent.change(field(), { target: { value: "" } });
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onChangeMm).not.toHaveBeenCalled();
  });
});
