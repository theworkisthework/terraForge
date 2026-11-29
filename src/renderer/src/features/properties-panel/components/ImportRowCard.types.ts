import type { DragEvent } from "react";
import type { StrokePreviewChanges } from "../hooks/useSyncedStrokePreview";
import type { SvgImport, SvgPath } from "../../../../../types";
import type { OriginType } from "../../../../../types";
import type { RotStep } from "../utils/rotation";

export interface ImportRowCardProps {
  imp: SvgImport;
  indented: boolean;
  isSelected: boolean;
  isExpanded: boolean;
  isDragging: boolean;
  groupColor: string | null;
  expandedLayerKeys: Set<string>;
  isEditingName: boolean;
  editingNameValue: string;
  bedW: number;
  bedH: number;
  origin: OriginType;
  pageW: number;
  pageH: number;
  marginMM: number;
  canAlignToTemplate: boolean;
  templateAlignEnabled: boolean;
  templateAlignTarget: "page" | "margin";
  templateScaleEnabled: boolean;
  templateScaleTarget: "page" | "margin";
  ratioLocked: boolean;
  rotStep: RotStep;
  stepFlyoutOpen: boolean;
  showCentreMarker: boolean;
  onSelectImport: (importId: string | null) => void;
  onToggleExpand: (id: string) => void;
  onToggleVisibility: (importId: string, visible: boolean) => void;
  onStartRename: (importId: string, currentName: string) => void;
  onEditingNameChange: (nextValue: string) => void;
  onCommitName: (importId: string, nextName: string) => void;
  onCancelName: () => void;
  onDeleteImport: (importId: string) => void;
  onDragStart: (event: DragEvent<HTMLSpanElement>, importId: string) => void;
  onDragEnd: () => void;
  onToggleLayerCollapse: (importId: string, layerId: string) => void;
  onUpdateLayerVisibility: (
    importId: string,
    layerId: string,
    visible: boolean,
  ) => void;
  onUpdatePathVisibility: (
    importId: string,
    pathId: string,
    visible: boolean,
  ) => void;
  onUpdatePathFillEnabled: (
    importId: string,
    pathId: string,
    fillEnabled: boolean,
  ) => void;
  onUpdatePathStroke: (
    importId: string,
    pathId: string,
    strokeEnabled: boolean,
  ) => void;
  onUpdatePath: (
    importId: string,
    pathId: string,
    changes: Partial<
      Pick<
        SvgPath,
        "visible" | "strokeEnabled" | "fillEnabled" | "passCount" | "passMode"
      >
    >,
  ) => void;
  onRemovePath: (importId: string, pathId: string) => void;
  onUpdate: (changes: Partial<SvgImport>) => void;
  onTemplateAlignEnabledChange: (v: boolean) => void;
  onTemplateAlignTargetChange: (v: "page" | "margin") => void;
  onTemplateScaleEnabledChange: (v: boolean) => void;
  onTemplateScaleTargetChange: (v: "page" | "margin") => void;
  onRatioLockedChange: (v: boolean) => void;
  onToggleStepFlyout: () => void;
  onCloseStepFlyout: () => void;
  onSelectRotStep: (s: RotStep) => void;
  onToggleCentreMarker: () => void;
  onChangeStrokePreview: (changes: StrokePreviewChanges) => void;
  onApplyHatch: (
    importId: string,
    spacingMM: number,
    angleDeg: number,
    enabled: boolean,
  ) => void;
}
