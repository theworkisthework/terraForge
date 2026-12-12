import { CUSTOM_PAGE_SIZE_GROUP, MAX_PAGE_SIDE_MM, type PageSize } from "../../../types";
import { MM_PER_INCH } from "./units";

/** A number with at most `decimals` places, without trailing zeros. */
function trimmed(value: number, decimals: number): string {
  return String(Number(value.toFixed(decimals)));
}

/** A page's size for reading, in mm and inches: "101.6 × 152.4 mm (4 × 6 in)". */
export function formatPageDimensions(size: Pick<PageSize, "widthMM" | "heightMM">): string {
  const mm = `${trimmed(size.widthMM, 1)} × ${trimmed(size.heightMM, 1)} mm`;
  const inches = `${trimmed(size.widthMM / MM_PER_INCH, 2)} × ${trimmed(size.heightMM / MM_PER_INCH, 2)} in`;
  return `${mm} (${inches})`;
}

/** Page sizes in the order and under the headings a list of them shows. */
export function groupPageSizes(sizes: PageSize[]): { group: string; sizes: PageSize[] }[] {
  const groups: { group: string; sizes: PageSize[] }[] = [];
  for (const size of sizes) {
    const group = size.group ?? CUSTOM_PAGE_SIZE_GROUP;
    const existing = groups.find((g) => g.group === group);
    if (existing) existing.sizes.push(size);
    else groups.push({ group, sizes: [size] });
  }
  return groups;
}

/** A fresh id for a custom page size, unlike any built-in one. */
export function newCustomPageSizeId(): string {
  return `custom-${crypto.randomUUID()}`;
}

export interface PageSizeDraft {
  name: string;
  widthMM: number | undefined;
  heightMM: number | undefined;
}

/**
 * Why a page size being added or edited cannot be saved yet, or null when it
 * can. `others` are the custom sizes it must not share a name with.
 */
export function pageSizeDraftProblem(draft: PageSizeDraft, others: PageSize[]): string | null {
  const name = draft.name.trim();
  if (name === "") return "Give the page size a name.";
  if (others.some((size) => size.name.trim().toLowerCase() === name.toLowerCase()))
    return `There is already a custom page size called "${name}". Choose a unique name.`;
  if (draft.widthMM === undefined || draft.heightMM === undefined) return "Enter a width and a height.";
  if (!(draft.widthMM > 0 && draft.heightMM > 0)) return "Width and height must be more than zero.";
  if (draft.widthMM > MAX_PAGE_SIDE_MM || draft.heightMM > MAX_PAGE_SIDE_MM)
    return `Width and height can be at most ${MAX_PAGE_SIDE_MM} mm.`;
  return null;
}
