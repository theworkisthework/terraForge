import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { useEditKeyboardShortcuts } from "@renderer/hooks/useEditKeyboardShortcuts";
import { TEXT_SCOPE_ATTR } from "@renderer/utils/textScope";

const actions = {
  copyImport: vi.fn(),
  cutImport: vi.fn(),
  pasteImport: vi.fn(),
  selectAllImports: vi.fn(),
  clearImports: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
};

function Harness() {
  useEditKeyboardShortcuts(
    { selectedImportId: "shape-1", clipboardImport: null, allImportsSelected: false },
    actions,
  );
  return (
    <>
      <div data-testid="log" tabIndex={0} {...{ [TEXT_SCOPE_ATTR]: "" }}>
        <div>line one</div>
        <div>line two</div>
      </div>
      <button type="button">elsewhere</button>
    </>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.getSelection()?.removeAllRanges();
});

describe("useEditKeyboardShortcuts with a text scope", () => {
  it("Ctrl+A selects the focused log's text instead of every shape", () => {
    const { getByTestId } = render(<Harness />);
    getByTestId("log").focus();
    fireEvent.keyDown(window, { key: "a", ctrlKey: true });
    expect(actions.selectAllImports).not.toHaveBeenCalled();
    expect(window.getSelection()?.toString()).toContain("line one");
    expect(window.getSelection()?.toString()).toContain("line two");
  });

  it("Ctrl+C and Ctrl+X leave the selected shape alone while the log has focus", () => {
    const { getByTestId } = render(<Harness />);
    getByTestId("log").focus();
    fireEvent.keyDown(window, { key: "c", ctrlKey: true });
    fireEvent.keyDown(window, { key: "x", ctrlKey: true });
    expect(actions.copyImport).not.toHaveBeenCalled();
    expect(actions.cutImport).not.toHaveBeenCalled();
  });

  it("acts on the canvas as before when focus is elsewhere", () => {
    const { getByText } = render(<Harness />);
    getByText("elsewhere").focus();
    fireEvent.keyDown(window, { key: "c", ctrlKey: true });
    fireEvent.keyDown(window, { key: "a", ctrlKey: true });
    expect(actions.copyImport).toHaveBeenCalledWith("shape-1");
    expect(actions.selectAllImports).toHaveBeenCalled();
  });

  it("routes the Edit menu's Select All to the focused log too", () => {
    let menuSelectAll = () => {};
    vi.mocked(window.terraForge.edit.onMenuSelectAll).mockImplementation((cb) => {
      menuSelectAll = cb;
      return () => {};
    });
    const { getByTestId } = render(<Harness />);
    getByTestId("log").focus();
    menuSelectAll();
    expect(actions.selectAllImports).not.toHaveBeenCalled();
    expect(window.getSelection()?.toString()).toContain("line one");
  });
});
