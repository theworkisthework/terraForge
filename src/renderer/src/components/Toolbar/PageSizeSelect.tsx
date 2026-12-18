import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Star } from "lucide-react";
import { CUSTOM_PAGE_SIZE_GROUP, type PageSize } from "../../../../types";
import { FAVOURITE_PAGE_SIZES_GROUP, useAppConfigStore } from "../../store/appConfigStore";
import { groupPageSizes } from "../../utils/pageSizes";

interface PageSizeSelectProps {
  /** The id of the page on the canvas; null for no page. */
  value: string | null;
  pageSizes: PageSize[];
  onChange: (sizeId: string | null) => void;
}

/** A row of the open menu: "No page", a section heading, or a size. `level`
 * is its depth (1 at the top); `parentKey` the heading it sits under. */
export type PageMenuRow =
  | { key: string; kind: "none"; label: string; level: 1; parentKey?: undefined }
  | {
      key: string;
      kind: "group";
      label: string;
      group: string;
      count: number;
      open: boolean;
      level: number;
      parentKey?: string;
    }
  | { key: string; kind: "size"; label: string; size: PageSize; group: string; level: number; parentKey: string }
  | { key: string; kind: "hint"; label: string; level: number; parentKey: string };

/** What an empty Favourites section shows. */
export const EMPTY_FAVOURITES_HINT = "Star a page size to add it here";

/** The heading the built-in sections are folded into. */
export const STANDARD_PAGE_SIZES_GROUP = "Standard";

/** A section of the menu: sizes under a heading, or (Standard) sections under one. */
export interface PageMenuSection {
  group: string;
  sizes: PageSize[];
  sections?: PageMenuSection[];
}

const NONE_KEY = "none";
const groupKey = (group: string) => `group:${group}`;
/** A size can be listed twice (in Favourites and its own section), so its key names the section too. */
const sizeKey = (group: string, id: string) => `size:${group}:${id}`;

/**
 * The menu's sections: Favourites (always, so it can say how to fill it) and
 * Custom (when there are any) at the top, then the built-in sections inside Standard.
 */
function pageMenuSections(pageSizes: PageSize[], favouriteIds: string[]): PageMenuSection[] {
  const favourites = favouriteIds
    .map((id) => pageSizes.find((size) => size.id === id))
    .filter((size): size is PageSize => size !== undefined);
  const top: PageMenuSection[] = [{ group: FAVOURITE_PAGE_SIZES_GROUP, sizes: favourites }];
  const builtIn: PageMenuSection[] = [];
  for (const section of groupPageSizes(pageSizes)) {
    (section.group === CUSTOM_PAGE_SIZE_GROUP ? top : builtIn).push(section);
  }
  if (builtIn.length > 0) {
    top.push({ group: STANDARD_PAGE_SIZES_GROUP, sizes: builtIn.flatMap((s) => s.sizes), sections: builtIn });
  }
  return top;
}

/** The headings to open to show `sizeId` in its own (not the Favourites) section. */
function pathTo(sections: PageMenuSection[], sizeId: string): string[] | null {
  for (const section of sections) {
    if (section.group === FAVOURITE_PAGE_SIZES_GROUP) continue;
    if (section.sections) {
      const inner = pathTo(section.sections, sizeId);
      if (inner) return [section.group, ...inner];
    } else if (section.sizes.some((size) => size.id === sizeId)) {
      return [section.group];
    }
  }
  return null;
}

/** The rows the open menu shows: "No page", then each heading, with what is in it if open. */
export function pageMenuRows(sections: PageMenuSection[], openGroups: string[]): PageMenuRow[] {
  const rows: PageMenuRow[] = [{ key: NONE_KEY, kind: "none", label: "No page", level: 1 }];
  const add = (list: PageMenuSection[], level: number, parentKey?: string) => {
    for (const { group, sizes, sections: inner } of list) {
      const open = openGroups.includes(group);
      const key = groupKey(group);
      rows.push({ key, kind: "group", label: group, group, count: sizes.length, open, level, parentKey });
      if (!open) continue;
      if (inner) add(inner, level + 1, key);
      else if (sizes.length === 0) {
        rows.push({ key: `hint:${group}`, kind: "hint", label: EMPTY_FAVOURITES_HINT, level: level + 1, parentKey: key });
      } else {
        for (const size of sizes) {
          rows.push({ key: sizeKey(group, size.id), kind: "size", label: size.name, size, group, level: level + 1, parentKey: key });
        }
      }
    }
  };
  add(sections, 1);
  return rows;
}

/** What a key does in the open menu, given the rows and the active one. */
type KeyAction =
  | { type: "move"; index: number }
  | { type: "fold"; group: string; open: boolean }
  | { type: "activate" }
  | { type: "favourite" }
  | { type: "close"; refocus: boolean }
  | { type: "type"; char: string }
  | null;

function keyAction(key: string, rows: PageMenuRow[], index: number): KeyAction {
  const row = rows[index];
  const clamp = (i: number) => Math.max(0, Math.min(rows.length - 1, i));
  switch (key) {
    case "ArrowDown":
      return { type: "move", index: clamp(index + 1) };
    case "ArrowUp":
      return { type: "move", index: clamp(index - 1) };
    case "Home":
      return { type: "move", index: 0 };
    case "End":
      return { type: "move", index: rows.length - 1 };
    case "ArrowRight":
      if (row.kind !== "group") return { type: "move", index };
      return row.open ? { type: "move", index: clamp(index + 1) } : { type: "fold", group: row.group, open: true };
    case "ArrowLeft":
      if (row.kind === "group" && row.open) return { type: "fold", group: row.group, open: false };
      if (row.parentKey) return { type: "move", index: rows.findIndex((r) => r.key === row.parentKey) };
      return { type: "move", index };
    case "Enter":
    case " ":
      return { type: "activate" };
    case "*":
      return { type: "favourite" };
    case "Escape":
      return { type: "close", refocus: true };
    default:
      return key.length === 1 ? { type: "type", char: key.toLowerCase() } : null;
  }
}

/**
 * The toolbar's page menu: page sizes under headings that fold away, as a
 * tree: Favourites and Custom first, the built-in sections inside Standard.
 * A star on each size adds it to Favourites.
 * Sections left open and favourites are remembered; the section holding the
 * current page opens with the menu.
 *
 * Keys, as in a tree: Up/Down move, Right opens a section (or steps into
 * it), Left closes it (or steps out to its heading), Enter/Space choose a
 * size or fold a section, * stars a size, Home/End jump, typing jumps by
 * name, Escape and Tab close.
 */
export function PageSizeSelect({ value, pageSizes, onChange }: PageSizeSelectProps) {
  const openGroups = useAppConfigStore((s) => s.pageMenuOpenGroups);
  const setOpenGroups = useAppConfigStore((s) => s.setPageMenuOpenGroups);
  const favouriteIds = useAppConfigStore((s) => s.favouritePageSizeIds);
  const toggleFavourite = useAppConfigStore((s) => s.toggleFavouritePageSize);
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string>(NONE_KEY);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const treeRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();

  const current = value === null ? null : pageSizes.find((s) => s.id === value);
  const sections = useMemo(() => pageMenuSections(pageSizes, favouriteIds), [pageSizes, favouriteIds]);
  const rows = useMemo(() => pageMenuRows(sections, openGroups), [sections, openGroups]);
  const activeIndex = Math.max(0, rows.findIndex((r) => r.key === activeKey));
  const optionId = (key: string) => `${id}-${key.replace(/[^\w-]/g, "_")}`;

  const setGroupOpen = (group: string, isOpen: boolean) => {
    const others = openGroups.filter((g) => g !== group);
    setOpenGroups(isOpen ? [...others, group] : others);
  };

  const openMenu = () => {
    // The current page is highlighted in Favourites if it is showing there;
    // otherwise its own section (and Standard, for a built-in) opens, so it is in view.
    let key = NONE_KEY;
    if (current) {
      const inFavourites =
        openGroups.includes(FAVOURITE_PAGE_SIZES_GROUP) && favouriteIds.includes(current.id);
      const path = inFavourites ? [FAVOURITE_PAGE_SIZES_GROUP] : pathTo(sections, current.id);
      if (path) {
        const toOpen = path.filter((g) => !openGroups.includes(g));
        if (toOpen.length > 0) setOpenGroups([...openGroups, ...toOpen]);
        key = sizeKey(path[path.length - 1], current.id);
      }
    }
    setActiveKey(key);
    setOpen(true);
  };

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const activate = (row: PageMenuRow) => {
    if (row.kind === "hint") return;
    if (row.kind === "group") {
      setGroupOpen(row.group, !row.open);
      return;
    }
    onChange(row.kind === "size" ? row.size.id : null);
    close(true);
  };

  // Focus the tree when it opens, and keep the active row in view.
  useEffect(() => {
    if (open) treeRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open) document.getElementById(optionId(activeKey))?.scrollIntoView?.({ block: "nearest" });
  });

  // A click anywhere else closes the menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  /** Type to jump: the next row whose name starts with what was typed. */
  const typeAhead = (char: string) => {
    const now = Date.now();
    const text = (now - typed.current.at < 600 ? typed.current.text : "") + char;
    typed.current = { text, at: now };
    const start = text.length === 1 ? activeIndex + 1 : activeIndex;
    for (let i = 0; i < rows.length; i++) {
      const candidate = rows[(start + i) % rows.length];
      // Not the empty-Favourites hint: it is no place to land.
      if (candidate.kind !== "hint" && candidate.label.toLowerCase().startsWith(text)) {
        setActiveKey(candidate.key);
        return;
      }
    }
  };

  const onTreeKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Tab") {
      close(false);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const action = keyAction(e.key, rows, activeIndex);
    if (!action) return;
    const row = rows[activeIndex];
    if (action.type === "move") setActiveKey(rows[action.index].key);
    else if (action.type === "fold") setGroupOpen(action.group, action.open);
    else if (action.type === "activate") activate(row);
    else if (action.type === "favourite" && row.kind === "size") toggleFavourite(row.size.id);
    else if (action.type === "close") close(action.refocus);
    else if (action.type === "type") typeAhead(action.char);
    e.preventDefault();
    e.stopPropagation();
  };

  const label = value === null ? "No page" : (current?.name ?? "Unknown page");

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="tree"
        aria-expanded={open}
        aria-label={`Page: ${label}`}
        title="Page template — adds a size guide overlay to the canvas"
        className="flex items-center gap-1 bg-app border border-border-ui rounded px-2 py-1 text-sm text-content w-[110px]"
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        <span className="flex-1 min-w-0 truncate text-left">{label}</span>
        <ChevronDown size={12} className="shrink-0 text-content-muted" aria-hidden="true" />
      </button>

      {open && (
        <ul
          ref={treeRef}
          role="tree"
          aria-label="Page sizes"
          tabIndex={-1}
          aria-activedescendant={optionId(rows[activeIndex].key)}
          onKeyDown={onTreeKeyDown}
          className="absolute left-0 top-full mt-1 z-50 w-[240px] max-h-[min(70vh,520px)] overflow-y-auto bg-panel border border-border-ui rounded-lg shadow-2xl py-1 text-sm focus:outline-none"
        >
          {rows.map((row) => (
            <PageMenuItem
              key={row.key}
              id={optionId(row.key)}
              row={row}
              active={row.key === rows[activeIndex].key}
              selected={row.kind === "none" ? value === null : row.kind === "size" && row.size.id === value}
              favourite={row.kind === "size" && favouriteIds.includes(row.size.id)}
              onHover={() => setActiveKey(row.key)}
              onClick={() => activate(row)}
              onToggleFavourite={() => row.kind === "size" && toggleFavourite(row.size.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

interface PageMenuItemProps {
  id: string;
  row: PageMenuRow;
  /** The row the keys act on. */
  active: boolean;
  /** The page on the canvas. */
  selected: boolean;
  favourite: boolean;
  onHover: () => void;
  onClick: () => void;
  onToggleFavourite: () => void;
}

/** Left padding for a row at `level`, in px. Each level steps in by a
 * chevron and its gap, so a row lines up with its heading's text. */
function indent(level: number): number {
  return 8 + (level - 1) * 18;
}

function PageMenuItem({ id, row, active, selected, favourite, onHover, onClick, onToggleFavourite }: PageMenuItemProps) {
  const base = `flex items-center gap-1.5 pr-2 py-1 cursor-pointer select-none ${
    active ? "bg-secondary/60 text-content" : "text-content-muted"
  }`;
  if (row.kind === "group") {
    return (
      <li
        id={id}
        role="treeitem"
        aria-expanded={row.open}
        aria-level={row.level}
        style={{ paddingLeft: indent(row.level) }}
        className={`${base} mt-0.5 text-xs font-semibold uppercase tracking-wider`}
        onMouseEnter={onHover}
        onClick={onClick}
      >
        {row.open ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronRight size={12} aria-hidden="true" />}
        <span className="flex-1">{row.label}</span>
        <span className="text-[10px] font-normal text-content-faint">{row.count}</span>
      </li>
    );
  }
  if (row.kind === "hint") {
    return (
      <li
        id={id}
        role="treeitem"
        aria-disabled="true"
        aria-level={row.level}
        aria-label={row.label}
        style={{ paddingLeft: indent(row.level) }}
        className={`flex items-center gap-1.5 pr-2 py-1 select-none text-xs italic text-content-faint ${
          active ? "bg-secondary/30" : ""
        }`}
        onMouseEnter={onHover}
      >
        <Star size={11} aria-hidden="true" className="shrink-0" />
        <span>{row.label}</span>
      </li>
    );
  }
  return (
    <li
      id={id}
      role="treeitem"
      aria-label={row.label}
      aria-selected={selected}
      aria-level={row.level}
      // A size lines up with its heading's text, past the chevron.
      style={{ paddingLeft: indent(row.level) }}
      className={`${base} ${selected ? "text-content" : ""}`}
      onMouseEnter={onHover}
      onClick={onClick}
    >
      <span className="flex-1 min-w-0 truncate">{row.label}</span>
      {selected && <Check size={12} className="shrink-0 text-accent" aria-hidden="true" />}
      {row.kind === "size" && (
        // Not a tab stop: the menu's keys reach it as *.
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={favourite}
          aria-label={favourite ? `Remove ${row.label} from favourites` : `Add ${row.label} to favourites`}
          title={favourite ? "Remove from favourites (*)" : "Add to favourites (*)"}
          className={`shrink-0 p-0.5 rounded transition-colors ${
            favourite ? "text-yellow-400" : "text-content-faint opacity-50 hover:opacity-100 hover:text-content"
          }`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            // Starring a size is not choosing it.
            e.stopPropagation();
            onToggleFavourite();
          }}
        >
          <Star size={12} fill={favourite ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
