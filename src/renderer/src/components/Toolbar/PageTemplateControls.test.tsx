import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PageTemplateControls } from "./PageTemplateControls";
import { useAppConfigStore } from "../../store/appConfigStore";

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
