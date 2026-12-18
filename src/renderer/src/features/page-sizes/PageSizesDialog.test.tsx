import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PageTemplate } from "../../../../types";
import { PageSizesDialog } from "./PageSizesDialog";
import { useCanvasStore } from "../../store/canvasStore";
import { useAppConfigStore } from "../../store/appConfigStore";

const save = () => vi.mocked(window.terraForge.config.saveCustomPageSizes);
const card = { id: "c1", name: "Card", widthMM: 100, heightMM: 150 };

function open(pageTemplate: PageTemplate | null = null) {
  const setPageTemplate = vi.fn();
  const onClose = vi.fn();
  render(<PageSizesDialog pageTemplate={pageTemplate} setPageTemplate={setPageTemplate} onClose={onClose} />);
  return { setPageTemplate, onClose, user: userEvent.setup() };
}

const form = () => screen.getByRole("form");

beforeEach(() => {
  vi.clearAllMocks();
  save().mockResolvedValue(undefined);
  useCanvasStore.getState().setCustomPageSizes([]);
  useCanvasStore.setState({ pageTemplate: null });
  useAppConfigStore.setState({ displayUnit: "mm" });
});

describe("PageSizesDialog", () => {
  it("creates a page size typed in inches, saved in mm and kept portrait, and puts it on the canvas", async () => {
    const { user, setPageTemplate } = open();

    expect(form().getAttribute("aria-label")).toBe("New page size");
    await user.type(within(form()).getByRole("textbox"), "Postcard");
    await user.click(within(form()).getByRole("radio", { name: "Inches" }));
    await user.type(within(form()).getByLabelText("Width"), "6");
    await user.type(within(form()).getByLabelText("Height"), "4");
    await user.click(within(form()).getByRole("button", { name: "Create" }));

    const [saved] = save().mock.calls[0][0];
    expect(saved).toMatchObject({ name: "Postcard", widthMM: 101.6, heightMM: 152.4 });
    expect(setPageTemplate).toHaveBeenCalledWith(expect.objectContaining({ sizeId: saved.id }));
    // The new size is listed, and is now the one being edited.
    expect(screen.getByRole("button", { name: /^Postcard,/ }).getAttribute("aria-current")).toBe("true");
    expect(form().getAttribute("aria-label")).toBe("Edit Postcard");
  });

  it("does not say a new size clashes with itself while it is being saved", async () => {
    let finish!: () => void;
    save().mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { user } = open();

    await user.type(within(form()).getByRole("textbox"), "Square");
    await user.type(within(form()).getByLabelText("Width"), "200");
    await user.type(within(form()).getByLabelText("Height"), "200");
    await user.click(within(form()).getByRole("button", { name: "Create" }));

    // Listed already, the save still under way.
    expect(useCanvasStore.getState().customPageSizes).toHaveLength(1);
    expect(within(form()).getByRole("status").textContent).not.toMatch(/already/);
    await act(async () => finish());
    expect(within(form()).getByRole("status").textContent).not.toMatch(/already/);
  });

  it("will not create a size without a name", async () => {
    const { user } = open();

    await user.type(within(form()).getByLabelText("Width"), "100");
    await user.type(within(form()).getByLabelText("Height"), "100");
    await user.click(within(form()).getByRole("button", { name: "Create" }));

    expect(within(form()).getByRole("status").textContent).toMatch(/name/i);
    expect(save()).not.toHaveBeenCalled();
  });

  it("opens on the custom page the canvas shows, and edits it", async () => {
    useCanvasStore.getState().setCustomPageSizes([card]);
    const { user, setPageTemplate } = open({ sizeId: "c1", landscape: false, marginMM: 10 });

    expect(form().getAttribute("aria-label")).toBe("Edit Card");
    const width = within(form()).getByLabelText("Width");
    await user.clear(width);
    await user.type(width, "120");
    await user.click(within(form()).getByRole("button", { name: "Save" }));

    expect(save()).toHaveBeenCalledWith([{ ...card, widthMM: 120 }]);
    expect(setPageTemplate).not.toHaveBeenCalled();
    expect(within(form()).getByRole("status").textContent).toBe("Saved.");
  });

  it("asks before discarding unsaved changes when another size is picked", async () => {
    useCanvasStore.getState().setCustomPageSizes([card]);
    const { user } = open();

    await user.type(within(form()).getByRole("textbox"), "Half done");
    await user.click(screen.getByRole("button", { name: /^Card,/ }));
    expect(screen.getByRole("dialog", { name: "Discard Changes?" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(form().getAttribute("aria-label")).toBe("New page size");

    await user.click(screen.getByRole("button", { name: /^Card,/ }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(form().getAttribute("aria-label")).toBe("Edit Card");
  });

  it("lists sizes compactly, and starts a new one from the + button", async () => {
    useCanvasStore.getState().setCustomPageSizes([card]);
    const { user } = open({ sizeId: "c1", landscape: false, marginMM: 10 });

    const list = screen.getByRole("list", { name: "Your page sizes" });
    expect(within(list).getByRole("button", { name: /^Card,/ }).textContent).toBe("Card100 × 150 mm (3.94 × 5.91 in)");
    const newButton = screen.getByRole("button", { name: "New page size" });
    expect(newButton.getAttribute("aria-pressed")).toBe("false");

    await user.click(newButton);

    expect(form().getAttribute("aria-label")).toBe("New page size");
    expect(newButton.getAttribute("aria-pressed")).toBe("true");
  });

  it("asks before closing with unsaved changes", async () => {
    const { user, onClose } = open();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.type(within(form()).getByRole("textbox"), "x");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("deleting the page on the canvas takes the page off the canvas", async () => {
    useCanvasStore.getState().setCustomPageSizes([card]);
    useCanvasStore.setState({ pageTemplate: { sizeId: "c1", landscape: false, marginMM: 10 } });
    const { user } = open({ sizeId: "c1", landscape: false, marginMM: 10 });

    await user.click(screen.getByRole("button", { name: "Delete Card" }));
    const confirm = screen.getByRole("dialog", { name: "Delete Page Size" });
    expect(confirm.textContent).toMatch(/shown on the canvas/);
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(save()).toHaveBeenCalledWith([]);
    expect(useCanvasStore.getState().pageTemplate).toBeNull();
    expect(form().getAttribute("aria-label")).toBe("New page size");
  });

  it("deleting another size leaves the one being edited, edits and all", async () => {
    const other = { id: "c2", name: "Other", widthMM: 50, heightMM: 60 };
    useCanvasStore.getState().setCustomPageSizes([card, other]);
    const { user } = open({ sizeId: "c1", landscape: false, marginMM: 10 });

    await user.type(within(form()).getByRole("textbox"), " edited");
    await user.click(screen.getByRole("button", { name: "Delete Other" }));
    await user.click(within(screen.getByRole("dialog", { name: "Delete Page Size" })).getByRole("button", { name: "Delete" }));

    expect(save()).toHaveBeenCalledWith([card]);
    expect(form().getAttribute("aria-label")).toBe("Edit Card");
    expect(within(form()).getByRole("textbox")).toHaveProperty("value", "Card edited");
  });

  it("says so, and keeps the size, when deleting fails", async () => {
    useCanvasStore.getState().setCustomPageSizes([card]);
    save().mockRejectedValue(new Error("disk full"));
    const { user } = open({ sizeId: "c1", landscape: false, marginMM: 10 });

    await user.click(screen.getByRole("button", { name: "Delete Card" }));
    await user.click(within(screen.getByRole("dialog", { name: "Delete Page Size" })).getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/Could not delete "Card": disk full/);
    expect(useCanvasStore.getState().customPageSizes).toEqual([card]);
    expect(screen.getByRole("button", { name: /^Card,/ })).toBeTruthy();
    expect(form().getAttribute("aria-label")).toBe("Edit Card");
  });

  it("closes on Escape, asking first when there are unsaved changes", async () => {
    const { user, onClose } = open();

    await user.type(within(form()).getByRole("textbox"), "Half done");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Discard Changes?" })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();

    // Escape in the question keeps the dialog and its changes.
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Discard Changes?" })).toBeNull();
    expect(within(form()).getByRole("textbox")).toHaveProperty("value", "Half done");

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape straight away with nothing unsaved", async () => {
    const { user, onClose } = open();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the old sizes and says so when saving fails", async () => {
    save().mockRejectedValue(new Error("disk full"));
    const { user } = open();

    await user.type(within(form()).getByRole("textbox"), "Big");
    await user.type(within(form()).getByLabelText("Width"), "100");
    await user.type(within(form()).getByLabelText("Height"), "100");
    await user.click(within(form()).getByRole("button", { name: "Create" }));

    expect(within(form()).getByRole("status").textContent).toMatch(/disk full/);
    expect(useCanvasStore.getState().customPageSizes).toEqual([]);
  });
});
