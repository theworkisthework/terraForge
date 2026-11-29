import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RulerOverlay, tickSpacing } from "./RulerOverlay";
import { useAppConfigStore } from "../../../store/appConfigStore";

afterEach(() => useAppConfigStore.setState({ displayUnit: "mm" }));

// 2 px per mm on screen (the canvas draws 3 px per mm at zoom 1), so the
// whole 300 × 200 mm bed fits the 800 × 600 px canvas.
const vp = { zoom: 2 / 3, panX: 0, panY: 0 };

function renderRulers() {
  return render(
    <RulerOverlay vp={vp} bedW={300} bedH={200} origin="bottom-left" containerW={800} containerH={600} />,
  );
}

/** The labels drawn on the rulers, without the corner's unit. */
function labels(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("text"))
    .map((t) => t.textContent ?? "")
    .filter((t) => t !== "mm" && t !== "in");
}

describe("tickSpacing", () => {
  it("divides inches in binary fractions", () => {
    expect(tickSpacing(500, "in")).toEqual([1, 1 / 16]);
    expect(tickSpacing(120, "in")).toEqual([1, 1 / 4]);
    expect(tickSpacing(30, "in")).toEqual([2, 1 / 2]);
    expect(tickSpacing(1, "in")).toEqual([24, 6]);
  });

  it("keeps the mm spacing it had", () => {
    expect(tickSpacing(40)).toEqual([5, 1]);
    expect(tickSpacing(0.5)).toEqual([200, 50]);
  });
});

describe("RulerOverlay", () => {
  it("labels the rulers in mm, and says so in the corner", () => {
    const { container } = renderRulers();
    expect(labels(container)).toContain("300");
    expect(screen.getByText("mm")).toBeInTheDocument();
  });

  it("labels the rulers in whole inches when inches are chosen", () => {
    useAppConfigStore.setState({ displayUnit: "in" });
    const { container } = renderRulers();
    const shown = labels(container);
    // 51 px per inch: a label every inch. 300 mm is 11.8 in.
    expect(shown).toContain("11");
    expect(shown).not.toContain("12");
    expect(shown.every((l) => Number.isInteger(Number(l)))).toBe(true);
    expect(screen.getByText("in")).toBeInTheDocument();
  });

  it("switches the app's unit from a right-click on a ruler", () => {
    renderRulers();
    fireEvent.contextMenu(screen.getByTestId("ruler-x"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Inches" }));
    expect(useAppConfigStore.getState().displayUnit).toBe("in");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("marks the current unit in the menu, and closes on Escape", () => {
    renderRulers();
    fireEvent.contextMenu(screen.getByTestId("ruler-y"));
    expect(screen.getByRole("menuitemradio", { name: "Millimetres" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("keeps a right-click on a ruler from starting a canvas pan", () => {
    let panStarted = false;
    render(
      <div onMouseDown={() => (panStarted = true)}>
        <RulerOverlay vp={vp} bedW={300} bedH={200} origin="bottom-left" containerW={800} containerH={600} />
      </div>,
    );
    fireEvent.mouseDown(screen.getByTestId("ruler-x"), { button: 2 });
    expect(panStarted).toBe(false);
    fireEvent.mouseDown(screen.getByTestId("ruler-x"), { button: 0 });
    expect(panStarted).toBe(true);
  });
});
