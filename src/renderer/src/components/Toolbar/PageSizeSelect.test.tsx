import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { mergePageSizes } from "../../../../types";
import { useAppConfigStore } from "../../store/appConfigStore";
import { PageSizeSelect } from "./PageSizeSelect";

const sizes = mergePageSizes([{ id: "c1", name: "Card", widthMM: 100, heightMM: 150 }]);

function Harness({ initial = null, onChange = () => {} }: { initial?: string | null; onChange?: (id: string | null) => void }) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <>
      <PageSizeSelect
        value={value}
        pageSizes={sizes}
        onChange={(id) => {
          setValue(id);
          onChange(id);
        }}
      />
      <button type="button">elsewhere</button>
    </>
  );
}

const heading = (name: string) => screen.getByRole("treeitem", { name: new RegExp(`^${name}`) });
const openGroups = () => useAppConfigStore.getState().pageMenuOpenGroups;

beforeEach(() => {
  useAppConfigStore.setState({ pageMenuOpenGroups: ["Favourites", "Custom"], favouritePageSizeIds: [] });
});

describe("PageSizeSelect", () => {
  it("shows Custom at the top, and the built-in sections folded inside Standard", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Page: No page" }));

    expect(heading("Custom").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("treeitem", { name: "Card" })).toBeTruthy();
    expect(heading("Standard").getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("treeitem", { name: /^ISO A/ })).toBeNull();

    await userEvent.click(heading("Standard"));

    expect(heading("ISO A").getAttribute("aria-level")).toBe("2");
    expect(heading("ISO A").getAttribute("aria-expanded")).toBe("false");
    expect(heading("ISO A").textContent).toBe("ISO A8");
    expect(screen.queryByRole("treeitem", { name: "A4" })).toBeNull();
    expect(openGroups()).toContain("Standard");
  });

  it("opens Standard and the section of a built-in current page", async () => {
    render(<Harness initial="a4" />);
    await userEvent.click(screen.getByRole("button", { name: "Page: A4" }));

    expect(heading("Standard").getAttribute("aria-expanded")).toBe("true");
    expect(heading("ISO A").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("treeitem", { name: "A4" }).getAttribute("aria-level")).toBe("3");
  });

  it("unfolds a section on click, chooses a size, and remembers the section open", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Page: No page" }));

    await userEvent.click(heading("Standard"));
    await userEvent.click(heading("ISO A"));
    await userEvent.click(screen.getByRole("treeitem", { name: "A3" }));

    expect(onChange).toHaveBeenCalledWith("a3");
    expect(screen.queryByRole("tree")).toBeNull();
    expect(screen.getByRole("button", { name: "Page: A3" })).toBeTruthy();
    expect(openGroups()).toContain("ISO A");
  });

  it("opens the current page's section, with the page marked", async () => {
    render(<Harness initial="env-dl" />);
    await userEvent.click(screen.getByRole("button", { name: "Page: DL" }));

    expect(screen.getByRole("treeitem", { name: "DL" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tree").getAttribute("aria-activedescendant")).toBe(
      screen.getByRole("treeitem", { name: "DL" }).id,
    );
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    screen.getByRole("button", { name: "Page: No page" }).focus();
    await user.keyboard("{ArrowDown}");
    const tree = screen.getByRole("tree");
    expect(document.activeElement).toBe(tree);

    // Type to Standard, open it, then type to the US heading, open it, step in,
    // and pick its second size.
    await user.keyboard("st{ArrowRight}");
    expect(heading("Standard").getAttribute("aria-expanded")).toBe("true");
    await new Promise((r) => setTimeout(r, 650)); // let the typed prefix lapse
    await user.keyboard("us");
    expect(tree.getAttribute("aria-activedescendant")).toBe(heading("US").id);
    await user.keyboard("{ArrowRight}");
    expect(heading("US").getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{ArrowRight}{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenCalledWith("legal");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Page: Legal" }));
  });

  it("folds a section with Left, stepping out to its heading first", async () => {
    const user = userEvent.setup();
    render(<Harness initial="c1" />);
    screen.getByRole("button", { name: "Page: Card" }).focus();
    await user.keyboard("{ArrowDown}{ArrowLeft}");

    expect(screen.getByRole("tree").getAttribute("aria-activedescendant")).toBe(heading("Custom").id);
    await user.keyboard("{ArrowLeft}");
    expect(heading("Custom").getAttribute("aria-expanded")).toBe("false");
    expect(openGroups()).not.toContain("Custom");
  });

  it("steps out of a folded section inside Standard to the Standard heading with Left", async () => {
    const user = userEvent.setup();
    useAppConfigStore.setState({ pageMenuOpenGroups: ["Standard"] });
    render(<Harness />);
    screen.getByRole("button", { name: "Page: No page" }).focus();
    await user.keyboard("{ArrowDown}");
    await user.keyboard("iso");
    expect(screen.getByRole("tree").getAttribute("aria-activedescendant")).toBe(heading("ISO A").id);

    await user.keyboard("{ArrowLeft}");

    expect(screen.getByRole("tree").getAttribute("aria-activedescendant")).toBe(heading("Standard").id);
  });

  it("closes on Escape without changing the page, and on a click elsewhere", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const button = screen.getByRole("button", { name: "Page: No page" });

    await user.click(button);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tree")).toBeNull();
    expect(document.activeElement).toBe(button);

    await user.click(button);
    await user.click(screen.getByRole("button", { name: "elsewhere" }));
    expect(screen.queryByRole("tree")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  describe("more keys", () => {
    const active = () => screen.getByRole("tree").getAttribute("aria-activedescendant");
    const itemId = (name: string) => screen.getByRole("treeitem", { name }).id;

    async function openFromKeyboard(initial: string | null = null) {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Harness initial={initial} onChange={onChange} />);
      screen.getByRole("button", { name: /^Page:/ }).focus();
      await user.keyboard("{ArrowDown}");
      return { user, onChange };
    }

    it("moves with Up, Home and End, staying within the list", async () => {
      const { user } = await openFromKeyboard();

      await user.keyboard("{ArrowUp}");
      expect(active()).toBe(itemId("No page"));
      await user.keyboard("{End}");
      expect(active()).toBe(heading("Standard").id);
      await user.keyboard("{ArrowDown}");
      expect(active()).toBe(heading("Standard").id);
      await user.keyboard("{ArrowUp}");
      expect(active()).toBe(itemId("Card"));
      await user.keyboard("{Home}");
      expect(active()).toBe(itemId("No page"));
    });

    it("does nothing with Right on a size, or Left on a top-level row", async () => {
      const { user } = await openFromKeyboard("c1");
      expect(active()).toBe(itemId("Card"));

      await user.keyboard("{ArrowRight}");
      expect(active()).toBe(itemId("Card"));

      await user.keyboard("{Home}{ArrowLeft}");
      expect(active()).toBe(itemId("No page"));
      expect(screen.getByRole("tree")).toBeTruthy();
    });

    it("closes on Tab without changing the page", async () => {
      const { user, onChange } = await openFromKeyboard();

      await user.keyboard("{Tab}");

      expect(screen.queryByRole("tree")).toBeNull();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("leaves Ctrl and Alt key combinations alone", async () => {
      const { user } = await openFromKeyboard();

      await user.keyboard("{Control>}s{/Control}{Alt>}s{/Alt}");

      expect(active()).toBe(itemId("No page"));
    });
  });

  it("opens with Up on the button, and closes when the button is clicked again", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const button = screen.getByRole("button", { name: "Page: No page" });

    button.focus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("tree")).toBeTruthy();
    expect(button.getAttribute("aria-expanded")).toBe("true");

    await user.click(button);
    expect(screen.queryByRole("tree")).toBeNull();
  });

  it("names a page it has no size for, and opens on No page for it", async () => {
    render(<Harness initial="gone" />);

    await userEvent.click(screen.getByRole("button", { name: "Page: Unknown page" }));

    const tree = screen.getByRole("tree");
    expect(tree.getAttribute("aria-activedescendant")).toBe(screen.getByRole("treeitem", { name: "No page" }).id);
    expect(screen.queryAllByRole("treeitem", { selected: true })).toHaveLength(0);
  });

  it("chooses No page", async () => {
    const onChange = vi.fn();
    render(<Harness initial="a4" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Page: A4" }));
    await userEvent.click(screen.getByRole("treeitem", { name: "No page" }));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  describe("favourites", () => {
    it("shows an empty Favourites section saying how to fill it", async () => {
      const onChange = vi.fn();
      render(<Harness onChange={onChange} />);
      await userEvent.click(screen.getByRole("button", { name: "Page: No page" }));

      expect(heading("Favourites").textContent).toBe("Favourites0");
      const hint = screen.getByRole("treeitem", { name: "Star a page size to add it here" });
      expect(hint.getAttribute("aria-disabled")).toBe("true");
      await userEvent.click(hint);
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole("tree")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Add Card to favourites" }).getAttribute("aria-pressed")).toBe("false");
    });

    it("does nothing when Enter is pressed on the empty Favourites hint", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Harness onChange={onChange} />);
      screen.getByRole("button", { name: "Page: No page" }).focus();
      await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
      expect(screen.getByRole("tree").getAttribute("aria-activedescendant")).toBe(
        screen.getByRole("treeitem", { name: "Star a page size to add it here" }).id,
      );

      await user.keyboard("{Enter}");

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole("tree")).toBeTruthy();
    });

    it("stars a size from its row without choosing it, and lists it first under Favourites", async () => {
      const onChange = vi.fn();
      render(<Harness onChange={onChange} />);
      await userEvent.click(screen.getByRole("button", { name: "Page: No page" }));
      await userEvent.click(heading("Standard"));
    await userEvent.click(heading("ISO A"));

      await userEvent.click(screen.getByRole("button", { name: "Add A4 to favourites" }));

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole("tree")).toBeTruthy();
      expect(useAppConfigStore.getState().favouritePageSizeIds).toEqual(["a4"]);
      const items = screen.getAllByRole("treeitem").map((el) => el.getAttribute("aria-label") ?? el.textContent);
      expect(items.slice(0, 3)).toEqual(["No page", "Favourites1", "A4"]);
      // Starred in both places it is listed.
      expect(screen.getAllByRole("button", { name: "Remove A4 from favourites" })).toHaveLength(2);
    });

    it("chooses a size from Favourites, and unstars it there", async () => {
      useAppConfigStore.setState({ favouritePageSizeIds: ["in-4x6", "a4"] });
      const onChange = vi.fn();
      render(<Harness onChange={onChange} />);
      await userEvent.click(screen.getByRole("button", { name: "Page: No page" }));

      await userEvent.click(screen.getAllByRole("button", { name: "Remove A4 from favourites" })[0]);
      expect(useAppConfigStore.getState().favouritePageSizeIds).toEqual(["in-4x6"]);

      await userEvent.click(screen.getAllByRole("treeitem", { name: "4×6 in" })[0]);
      expect(onChange).toHaveBeenCalledWith("in-4x6");
    });

    it("stars the highlighted size with *", async () => {
      const user = userEvent.setup();
      render(<Harness initial="c1" />);
      screen.getByRole("button", { name: "Page: Card" }).focus();
      await user.keyboard("{ArrowDown}*");

      expect(useAppConfigStore.getState().favouritePageSizeIds).toEqual(["c1"]);
    });

    it("highlights the current page in Favourites, without unfolding its own section", async () => {
      useAppConfigStore.setState({ favouritePageSizeIds: ["env-dl"] });
      render(<Harness initial="env-dl" />);
      await userEvent.click(screen.getByRole("button", { name: "Page: DL" }));

      expect(heading("Standard").getAttribute("aria-expanded")).toBe("false");
      const [dl] = screen.getAllByRole("treeitem", { name: "DL" });
      expect(screen.getByRole("tree").getAttribute("aria-activedescendant")).toBe(dl.id);
    });
  });
});
