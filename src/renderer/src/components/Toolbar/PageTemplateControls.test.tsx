import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PageTemplateControls } from "./PageTemplateControls";
import { useAppConfigStore } from "../../store/appConfigStore";
import { mergePageSizes } from "../../../../types";
import { useCanvasStore } from "../../store/canvasStore";

describe("PageTemplateControls grid toggle", () => {
  beforeEach(() => {
    useAppConfigStore.setState({ showGrid: true });
  });

  it("toggles grid visibility in the app config store", () => {
    render(<PageTemplateControls pageTemplate={null} pageSizes={[]} setPageTemplate={() => {}} />);
    const button = screen.getByRole("button", { name: "Show grid" });
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button);
    expect(useAppConfigStore.getState().showGrid).toBe(false);
    expect(button.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(button);
    expect(useAppConfigStore.getState().showGrid).toBe(true);
  });
});

describe("PageTemplateControls page list", () => {
  beforeEach(() => {
    useCanvasStore.getState().setCustomPageSizes([]);
    vi.mocked(window.terraForge.config.saveCustomPageSizes).mockResolvedValue(undefined);
  });

  it("lists the page sizes under their groups, custom sizes first", () => {
    render(
      <PageTemplateControls
        pageTemplate={null}
        pageSizes={mergePageSizes([{ id: "card", name: "Card", widthMM: 100, heightMM: 150 }])}
        setPageTemplate={() => {}}
       
      />,
    );

    const groups = screen.getAllByRole("group").map((g) => g.getAttribute("label"));
    expect(groups[0]).toBe("Custom");
    expect(groups).toEqual(expect.arrayContaining(["ISO A", "US", "Photo & card", "Postcards", "Envelopes"]));
    // Under both Photo & card and Postcards.
    expect(screen.getAllByRole("option", { name: "4×6 in" })).toHaveLength(2);
  });

  it("opens the Custom Page Sizes dialog from the pencil", async () => {
    render(<PageTemplateControls pageTemplate={null} pageSizes={[]} setPageTemplate={() => {}} />);

    await userEvent.click(screen.getByRole("button", { name: "Edit page sizes" }));

    expect(screen.getByRole("dialog", { name: "Custom Page Sizes" })).toBeTruthy();
  });
});
