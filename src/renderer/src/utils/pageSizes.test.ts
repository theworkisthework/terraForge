import { describe, it, expect } from "vitest";
import { BUILT_IN_PAGE_SIZES, mergePageSizes } from "../../../types";
import { formatPageDimensions, groupPageSizes, pageSizeDraftProblem } from "./pageSizes";

describe("formatPageDimensions", () => {
  it("gives mm and inches without trailing zeros", () => {
    expect(formatPageDimensions({ widthMM: 101.6, heightMM: 152.4 })).toBe("101.6 × 152.4 mm (4 × 6 in)");
    expect(formatPageDimensions({ widthMM: 210, heightMM: 297 })).toBe("210 × 297 mm (8.27 × 11.69 in)");
  });
});

describe("groupPageSizes", () => {
  it("keeps the order sizes come in, custom ones under Custom", () => {
    const groups = groupPageSizes(mergePageSizes([{ id: "c", name: "C", widthMM: 1, heightMM: 2 }]));
    expect(groups.map((g) => g.group)).toEqual(["Custom", "ISO A", "ISO SRA", "ISO B", "US", "Photo & card", "Art paper", "Postcards", "Envelopes"]);
    expect(groups.flatMap((g) => g.sizes)).toHaveLength(BUILT_IN_PAGE_SIZES.length + 1);
  });
});

describe("built-in page sizes", () => {
  it("have unique ids, are portrait, and keep the ids saved layouts use", () => {
    const ids = BUILT_IN_PAGE_SIZES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of BUILT_IN_PAGE_SIZES) expect(s.widthMM).toBeLessThanOrEqual(s.heightMM);
    expect(ids).toEqual(expect.arrayContaining(["a2", "a3", "a4", "a5", "a6", "letter", "legal", "tabloid"]));
  });
});

describe("pageSizeDraftProblem", () => {
  const others = [{ id: "card", name: "Card", widthMM: 100, heightMM: 150 }];

  it.each([
    [{ name: " ", widthMM: 10, heightMM: 10 }, /name/],
    [{ name: "card", widthMM: 10, heightMM: 10 }, /already/],
    [{ name: "New", widthMM: undefined, heightMM: 10 }, /width and a height/],
    [{ name: "New", widthMM: 0, heightMM: 10 }, /more than zero/],
    [{ name: "New", widthMM: 6000, heightMM: 10 }, /at most/],
  ])("explains what is wrong with %o", (draft, message) => {
    expect(pageSizeDraftProblem(draft, others)).toMatch(message);
  });

  it("is null for a usable size", () => {
    expect(pageSizeDraftProblem({ name: "Poster", widthMM: 500, heightMM: 700 }, others)).toBeNull();
  });
});
