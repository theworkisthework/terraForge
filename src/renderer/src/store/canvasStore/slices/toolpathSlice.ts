import type { CanvasStateCreator, ToolpathSlice } from "../types";
import type { GcodeToolpath } from "../../../utils/gcodeParser";
import { DEFAULT_STROKE_WIDTH_MM, MAX_STROKE_WIDTH_MM, MIN_STROKE_WIDTH_MM } from "../../../../../types";

export const createToolpathSlice: CanvasStateCreator<ToolpathSlice> = (
  set,
) => ({
  gcodeToolpath: null,
  gcodeSource: null,
  showCentreMarker: true,
  toolpathVisible: true,
  toolpathColorized: true,
  toolpathOpacity: 1,
  toolpathPenWidthMM: DEFAULT_STROKE_WIDTH_MM,
  toolpathHairline: false,
  plotProgressCuts: "",
  plotProgressRapids: "",
  plotProgressFrontierIndex: null,
  gcodePreviewLoading: false,

  setGcodePreviewLoading: (loading) =>
    set((state) => {
      state.gcodePreviewLoading = loading;
    }),

  setGcodeToolpath: (toolpath) =>
    set((state) => {
      state.gcodeToolpath = toolpath as GcodeToolpath;
      if (toolpath === null) {
        state.gcodeSource = null;
        state.toolpathSelected = false;
        state.plotProgressCuts = "";
        state.plotProgressRapids = "";
        state.plotProgressFrontierIndex = null;
      }
    }),

  setGcodeSource: (source) =>
    set((state) => {
      state.gcodeSource = source;
    }),

  toggleCentreMarker: () =>
    set((state) => {
      state.showCentreMarker = !state.showCentreMarker;
    }),

  setToolpathVisible: (visible) =>
    set((state) => {
      state.toolpathVisible = visible;
    }),

  setToolpathColorized: (colorized) =>
    set((state) => {
      state.toolpathColorized = colorized;
    }),

  setToolpathOpacity: (opacity) =>
    set((state) => {
      state.toolpathOpacity = Math.max(0.1, Math.min(1, opacity));
    }),

  setToolpathPenWidthMM: (widthMM) =>
    set((state) => {
      state.toolpathPenWidthMM = Math.max(MIN_STROKE_WIDTH_MM, Math.min(MAX_STROKE_WIDTH_MM, widthMM));
    }),

  setToolpathHairline: (hairline) =>
    set((state) => {
      state.toolpathHairline = hairline;
    }),

  setPlotProgress: (cuts, rapids, frontierIndex) =>
    set((state) => {
      state.plotProgressCuts = cuts;
      state.plotProgressRapids = rapids;
      if (frontierIndex !== undefined) {
        state.plotProgressFrontierIndex = frontierIndex;
      }
    }),

  clearPlotProgress: () =>
    set((state) => {
      state.plotProgressCuts = "";
      state.plotProgressRapids = "";
      state.plotProgressFrontierIndex = null;
    }),
});
