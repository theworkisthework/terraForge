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
    useAppConfigStore.setState({ pageMenuOpenGroups: ["Custom"] });
    useCanvasStore.getState().setCustomPageSizes([]);
    vi.mocked(window.terraForge.config.saveCustomPageSizes).mockResolvedValue(undefined);
  });

  it("chooses a page from the page menu", async () => {
    const setPageTemplate = vi.fn();
    render(
      <PageTemplateControls pageTemplate={null} pageSizes={mergePageSizes([])} setPageTemplate={setPageTemplate} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Page: No page" }));
    await userEvent.click(screen.getByRole("treeitem", { name: /^Standard/ }));
    await userEvent.click(screen.getByRole("treeitem", { name: /^ISO A/ }));
    await userEvent.click(screen.getByRole("treeitem", { name: "A4" }));

    expect(setPageTemplate).toHaveBeenCalledWith({ sizeId: "a4", landscape: true, marginMM: 20 });
  });

  it("takes the page away when No page is chosen", async () => {
    const setPageTemplate = vi.fn();
    render(
      <PageTemplateControls
        pageTemplate={{ sizeId: "a4", landscape: false, marginMM: 10 }}
        pageSizes={mergePageSizes([])}
        setPageTemplate={setPageTemplate}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Page: A4" }));
    await userEvent.click(screen.getByRole("treeitem", { name: "No page" }));

    expect(setPageTemplate).toHaveBeenCalledWith(null);
  });

  it("opens the Custom Page Sizes dialog from the pencil", async () => {
    render(<PageTemplateControls pageTemplate={null} pageSizes={[]} setPageTemplate={() => {}} />);

    await userEvent.click(screen.getByRole("button", { name: "Edit page sizes" }));

    expect(screen.getByRole("dialog", { name: "Custom Page Sizes" })).toBeTruthy();
  });
});
