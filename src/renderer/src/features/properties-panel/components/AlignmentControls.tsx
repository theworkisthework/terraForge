import { useAlignmentControlsModel } from "../hooks/useAlignmentControlsModel";
import { AlignmentButtonsRow } from "./AlignmentButtonsRow";
import { useMachineStore } from "../../../store/machineStore";

interface AlignmentControlsProps {
  objW: number;
  objH: number;
  bedW: number;
  bedH: number;
  origin: "bottom-left" | "top-left" | "bottom-right" | "top-right" | "center";
  pageW: number;
  pageH: number;
  marginMM: number;
  canAlignToTemplate: boolean;
  templateAlignEnabled: boolean;
  templateAlignTarget: "page" | "margin";
  onTemplateAlignEnabledChange: (enabled: boolean) => void;
  onTemplateAlignTargetChange: (target: "page" | "margin") => void;
  onAlignX: (x: number) => void;
  onAlignY: (y: number) => void;
}

export function AlignmentControls({
  objW,
  objH,
  bedW,
  bedH,
  origin,
  pageW,
  pageH,
  marginMM,
  canAlignToTemplate,
  templateAlignEnabled,
  templateAlignTarget,
  onTemplateAlignEnabledChange,
  onTemplateAlignTargetChange,
  onAlignX,
  onAlignY,
}: AlignmentControlsProps) {
  const pageOffset = useMachineStore((s) => s.activeConfig()?.pageOffset);
  const {
    leftTitle,
    centerHTitle,
    rightTitle,
    topTitle,
    centerVTitle,
    bottomTitle,
    targetControlDisabled,
    targetControlToneClass,
    onAlignLeft,
    onAlignCenterX,
    onAlignRight,
    onAlignTop,
    onAlignCenterY,
    onAlignBottom,
  } = useAlignmentControlsModel({
    // The active machine's, like the bed the page sits on.
    pageOffset,
    objW,
    objH,
    bedW,
    bedH,
    origin,
    pageW,
    pageH,
    marginMM,
    canAlignToTemplate,
    templateAlignEnabled,
    templateAlignTarget,
    onAlignX,
    onAlignY,
  });

  return (
    <div className="mb-2">
      <AlignmentButtonsRow
        leftTitle={leftTitle}
        centerHTitle={centerHTitle}
        rightTitle={rightTitle}
        topTitle={topTitle}
        centerVTitle={centerVTitle}
        bottomTitle={bottomTitle}
        onAlignLeft={onAlignLeft}
        onAlignCenterX={onAlignCenterX}
        onAlignRight={onAlignRight}
        onAlignTop={onAlignTop}
        onAlignCenterY={onAlignCenterY}
        onAlignBottom={onAlignBottom}
      />

      <div className="mt-1 flex items-center justify-between gap-1">
        <label className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] text-content-muted">
          <input
            type="checkbox"
            checked={templateAlignEnabled}
            disabled={!canAlignToTemplate}
            onChange={(e) => onTemplateAlignEnabledChange(e.target.checked)}
            className="h-3.5 w-3.5 shrink-0 accent-accent"
          />
          Align to template
        </label>
        <label
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] ${targetControlToneClass}`}
        >
          <input
            type="radio"
            name="align-template-target"
            value="page"
            checked={templateAlignTarget === "page"}
            disabled={targetControlDisabled}
            onChange={() => onTemplateAlignTargetChange("page")}
            className="h-3.5 w-3.5 shrink-0 accent-accent"
          />
          Page
        </label>
        <label
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] ${targetControlToneClass}`}
        >
          <input
            type="radio"
            name="align-template-target"
            value="margin"
            checked={templateAlignTarget === "margin"}
            disabled={targetControlDisabled}
            onChange={() => onTemplateAlignTargetChange("margin")}
            className="h-3.5 w-3.5 shrink-0 accent-accent"
          />
          Margin
        </label>
      </div>
    </div>
  );
}
