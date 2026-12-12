import type { StateCreator } from "zustand";
import type {
  SvgImport,
  SvgPath,
  VectorObject,
  LayerGroup,
  PageSize,
  PageTemplate,
} from "../../../../types";
import type { GcodeToolpath } from "../../utils/gcodeParser";

/** The part of the canvas that a layout file stores and undo restores. */
export interface CanvasDocument {
  imports: SvgImport[];
  layerGroups: LayerGroup[];
  pageTemplate: PageTemplate | null;
}

/** A document as it stood at one revision, kept for undo or redo. */
export interface HistoryEntry extends CanvasDocument {
  revision: number;
}

export interface ImportSlice {
  imports: SvgImport[];
  addImport: (imp: SvgImport) => void;
  removeImport: (id: string) => void;
  updateImport: (id: string, patch: Partial<SvgImport>) => void;
  /**
   * Stores a finished render. Unlike `updateImport` this is output the user
   * did not edit: it is not an undo step and not an unsaved change.
   */
  applyRenderResult: (id: string, patch: Partial<SvgImport>) => void;
  updatePath: (
    importId: string,
    pathId: string,
    patch: Partial<SvgPath>,
  ) => void;
  updateImportLayer: (
    importId: string,
    layerId: string,
    visible: boolean,
  ) => void;
  removePath: (importId: string, pathId: string) => void;
  clearImports: () => void;
  loadLayout: (
    imports: SvgImport[],
    layerGroups?: LayerGroup[],
    pageTemplate?: PageTemplate | null,
  ) => void;
  selectedImport: () => SvgImport | undefined;
  toVectorObjects: () => VectorObject[];
  applyHatch: (
    importId: string,
    spacingMM: number,
    angleDeg: number,
    enabled: boolean,
  ) => void;
}

export interface SelectionSlice {
  selectedImportId: string | null;
  selectedPathId: string | null;
  allImportsSelected: boolean;
  toolpathSelected: boolean;
  selectedGroupId: string | null;
  selectImport: (id: string | null) => void;
  selectToolpath: (selected: boolean) => void;
  selectGroup: (id: string | null) => void;
}

export interface ClipboardSlice {
  clipboardImport: SvgImport | null;
  copyImport: (id: string) => void;
  cutImport: (id: string) => void;
  pasteImport: () => void;
  selectAllImports: () => void;
}

export interface UndoRedoSlice {
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  /**
   * Identifies the document's current contents: every edit moves it to a new
   * number, and undo and redo move it back to the number of the state they
   * restore.
   */
  revision: number;
  /** The revision last saved to, or loaded from, a layout file. */
  savedRevision: number;
  undo: () => void;
  redo: () => void;
  /** Starts a gesture (a drag, say): its edits are recorded as one undo step
   *  by `commitGesture`, and not at all if nothing changed. */
  snapshotForGesture: () => void;
  commitGesture: () => void;
  /** Records that a layout file holds the document: as it stands, or as it
   *  was at `revision` if it may have changed while the file was written. */
  markSaved: (revision?: number) => void;
}

/** Whether the canvas holds work that no layout file has. An empty canvas
 *  never does: there is nothing on it to lose. */
export const hasUnsavedChanges = (state: CanvasState): boolean =>
  state.revision !== state.savedRevision && state.imports.length > 0;

export interface ToolpathSlice {
  gcodeToolpath: GcodeToolpath | null;
  gcodeSource: {
    path: string;
    name: string;
    source: "local" | "fs" | "sd";
  } | null;
  showCentreMarker: boolean;
  toolpathVisible: boolean;
  toolpathColorized: boolean;
  toolpathOpacity: number;
  /** Pen width the toolpath preview's cuts are drawn at, in mm. Preview only. */
  toolpathPenWidthMM: number;
  /** Draw the toolpath preview's cuts as constant-width hairlines instead. */
  toolpathHairline: boolean;
  plotProgressCuts: string;
  plotProgressRapids: string;
  /** Index of the last completed segment in gcodeToolpath.segments, or null.
   *  Set by the coordinate-matching fallback tracker (usePlotProgress) so
   *  consumers like the job ETA can estimate progress even when FluidNC
   *  doesn't report Ln: in its status. */
  plotProgressFrontierIndex: number | null;
  gcodePreviewLoading: boolean;
  setGcodeToolpath: (tp: GcodeToolpath | null) => void;
  setGcodeSource: (
    src: { path: string; name: string; source: "local" | "fs" | "sd" } | null,
  ) => void;
  toggleCentreMarker: () => void;
  setToolpathVisible: (visible: boolean) => void;
  setToolpathColorized: (colorized: boolean) => void;
  setToolpathOpacity: (opacity: number) => void;
  setToolpathPenWidthMM: (widthMM: number) => void;
  setToolpathHairline: (hairline: boolean) => void;
  setGcodePreviewLoading: (loading: boolean) => void;
  setPlotProgress: (
    cuts: string,
    rapids: string,
    frontierIndex?: number | null,
  ) => void;
  clearPlotProgress: () => void;
}

export interface PageTemplateSlice {
  pageTemplate: PageTemplate | null;
  setPageTemplate: (t: PageTemplate | null) => void;
  /** Every page size on offer: the custom sizes, then the built-ins. */
  pageSizes: PageSize[];
  /** The user's own page sizes, as saved in page-sizes.json. */
  customPageSizes: PageSize[];
  /** Replace the custom sizes (and so the sizes on offer). Not an undo step:
   * the sizes are settings, not part of the drawing. */
  setCustomPageSizes: (sizes: PageSize[]) => void;
}

export interface LayerGroupSlice {
  layerGroups: LayerGroup[];
  addLayerGroup: (name: string, color: string) => void;
  removeLayerGroup: (id: string) => void;
  updateLayerGroup: (
    id: string,
    patch: Partial<Pick<LayerGroup, "name" | "color">>,
  ) => void;
  assignImportToGroup: (importId: string, groupId: string | null) => void;
  toVectorObjectsForGroup: (groupId: string) => VectorObject[];
  toVectorObjectsUngrouped: () => VectorObject[];
}

export interface CanvasState
  extends
    ImportSlice,
    SelectionSlice,
    ClipboardSlice,
    UndoRedoSlice,
    ToolpathSlice,
    PageTemplateSlice,
    LayerGroupSlice {}

export type CanvasStateCreator<T> = StateCreator<
  CanvasState,
  [["zustand/immer", never]],
  [],
  T
>;
