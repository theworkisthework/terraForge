import { bedFrameFor, pageOffsetMM } from "../../../utils/pagePlacement";

interface UseAlignmentControlsModelArgs {
  objW: number;
  objH: number;
  bedW: number;
  bedH: number;
  origin?: "bottom-left" | "top-left" | "bottom-right" | "top-right" | "center";
  pageW: number;
  pageH: number;
  marginMM: number;
  canAlignToTemplate: boolean;
  /** The machine's page offset (`MachineConfig.pageOffset`). */
  pageOffset?: { x: number; y: number };
  templateAlignEnabled: boolean;
  templateAlignTarget: "page" | "margin";
  onAlignX: (x: number) => void;
  onAlignY: (y: number) => void;
}

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

export function useAlignmentControlsModel({
  objW,
  objH,
  bedW,
  bedH,
  origin = "bottom-left",
  pageW,
  pageH,
  marginMM,
  canAlignToTemplate,
  pageOffset,
  templateAlignEnabled,
  templateAlignTarget,
  onAlignX,
  onAlignY,
}: UseAlignmentControlsModelArgs) {
  const useTemplateBounds = templateAlignEnabled && canAlignToTemplate;
  const inset = useTemplateBounds
    ? templateAlignTarget === "margin"
      ? Math.min(Math.max(marginMM, 0), pageW / 2, pageH / 2)
      : 0
    : 0;
  // The page sits where the canvas draws it (and the G-code clips to it):
  // in the origin's corner, or centred on the bed for a centre origin,
  // moved by the machine's page offset.
  const page = useTemplateBounds
    ? pageOffsetMM(bedFrameFor(origin, bedW, bedH, pageOffset), pageW, pageH)
    : { x: 0, y: 0 };
  const minX = useTemplateBounds ? page.x + inset : 0;
  const maxX = useTemplateBounds ? page.x + pageW - inset : bedW;
  const minY = useTemplateBounds ? page.y + inset : 0;
  const maxY = useTemplateBounds ? page.y + pageH - inset : bedH;
  // Top and centre origins store import Y top-down, one object-height
  // above the visual top edge (see initialImportPosition).
  const isTopDown = origin === "top-left" || origin === "top-right" || origin === "center";

  const frameName = useTemplateBounds
    ? templateAlignTarget === "margin"
      ? "margin"
      : "page"
    : "bed";

  const centerX = minX + (maxX - minX - objW) / 2;
  const rightX = maxX - objW;
  const topY = isTopDown ? minY - objH : maxY - objH;
  const bottomY = isTopDown ? maxY - objH * 2 : minY;
  const centerY = (topY + bottomY) / 2;

  return {
    leftTitle: useTemplateBounds
      ? `Align left edge to ${frameName} left (X = ${roundToTenth(minX)})`
      : `Align left edge to bed left (X = ${roundToTenth(minX)})`,
    centerHTitle: useTemplateBounds
      ? `Centre horizontally (${frameName}) (X = ${roundToTenth(centerX)} mm)`
      : `Centre horizontally (X = ${roundToTenth(centerX)} mm)`,
    rightTitle: useTemplateBounds
      ? `Align right edge to ${frameName} right (X = ${roundToTenth(rightX)} mm)`
      : `Align right edge to bed right (X = ${roundToTenth(rightX)} mm)`,
    topTitle: useTemplateBounds
      ? `Align top edge to ${frameName} top (Y = ${roundToTenth(topY)} mm)`
      : `Align top edge to bed top (Y = ${roundToTenth(topY)} mm)`,
    centerVTitle: useTemplateBounds
      ? `Centre vertically (${frameName}) (Y = ${roundToTenth(centerY)} mm)`
      : `Centre vertically (Y = ${roundToTenth(centerY)} mm)`,
    bottomTitle: useTemplateBounds
      ? `Align bottom edge to ${frameName} bottom (Y = ${roundToTenth(bottomY)} mm)`
      : `Align bottom edge to bed bottom (Y = ${roundToTenth(bottomY)})`,
    targetControlDisabled: !templateAlignEnabled || !canAlignToTemplate,
    targetControlToneClass:
      templateAlignEnabled && canAlignToTemplate
        ? "text-content-muted"
        : "text-content-faint",
    onAlignLeft: () => onAlignX(minX),
    onAlignCenterX: () => onAlignX(centerX),
    onAlignRight: () => onAlignX(rightX),
    onAlignTop: () => onAlignY(topY),
    onAlignCenterY: () => onAlignY(centerY),
    onAlignBottom: () => onAlignY(bottomY),
  };
}
