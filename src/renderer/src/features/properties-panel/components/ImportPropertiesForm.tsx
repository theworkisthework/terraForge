import {
  DEFAULT_HATCH_ANGLE_DEG,
  DEFAULT_HATCH_SPACING_MM,
  DEFAULT_STROKE_WIDTH_MM,
} from "../../../../../types";
import { useImportPropertiesFormModel } from "../hooks/useImportPropertiesFormModel";
import type { ImportPropertiesFormProps } from "./ImportPropertiesForm.types";
import { AlignmentDimensionsSection } from "./AlignmentDimensionsSection";
import { HatchFillSection } from "./HatchFillSection";
import { PlotPointsSection } from "./PlotPointsSection";
import { PositionFieldsRow } from "./PositionFieldsRow";
import { StrokeOptionsSection } from "./StrokeOptionsSection";
import { StrokeWidthSection } from "./StrokeWidthSection";
import { TransformControlsSection } from "./TransformControlsSection";
import { BitmapRendererSection } from "./BitmapRendererSection";

export function ImportPropertiesForm({
  imp,
  bedW,
  bedH,
  origin,
  pageW,
  pageH,
  marginMM,
  canAlignToTemplate,
  templateAlignEnabled,
  templateAlignTarget,
  templateScaleEnabled,
  templateScaleTarget,
  ratioLocked,
  rotStep,
  stepFlyoutOpen,
  showCentreMarker,
  onUpdate,
  onTemplateAlignEnabledChange,
  onTemplateAlignTargetChange,
  onTemplateScaleEnabledChange,
  onTemplateScaleTargetChange,
  onRatioLockedChange,
  onToggleStepFlyout,
  onCloseStepFlyout,
  onSelectRotStep,
  onToggleCentreMarker,
  onChangeStrokePreview,
  onApplyHatch,
}: ImportPropertiesFormProps) {
  const {
    objW,
    objH,
    sharedTransformProps,
    onChangeX,
    onChangeY,
    onAlignX,
    onAlignY,
    onChangeScale,
    onChangeRotation,
  } = useImportPropertiesFormModel({
    imp,
    bedW,
    bedH,
    origin,
    pageW,
    pageH,
    marginMM,
    canScaleToTemplate: canAlignToTemplate,
    templateScaleEnabled,
    templateScaleTarget,
    ratioLocked,
    rotStep,
    stepFlyoutOpen,
    showCentreMarker,
    onUpdate,
    onRatioLockedChange,
    onTemplateScaleEnabledChange,
    onTemplateScaleTargetChange,
    onToggleStepFlyout,
    onCloseStepFlyout,
    onSelectRotStep,
    onToggleCentreMarker,
  });

  return (
    <>
      {imp.kind === "bitmap" && <BitmapRendererSection imp={imp} onUpdate={onUpdate} />}
      {/* X / Y — two columns (unconstrained: G-code clips to bed) */}
      <PositionFieldsRow
        x={imp.x}
        y={imp.y}
        onChangeX={onChangeX}
        onChangeY={onChangeY}
      />

      <AlignmentDimensionsSection
        objW={objW}
        objH={objH}
        bedW={bedW}
        bedH={bedH}
        origin={origin}
        pageW={pageW}
        pageH={pageH}
        marginMM={marginMM}
        canAlignToTemplate={canAlignToTemplate}
        templateAlignEnabled={templateAlignEnabled}
        templateAlignTarget={templateAlignTarget}
        onTemplateAlignEnabledChange={onTemplateAlignEnabledChange}
        onTemplateAlignTargetChange={onTemplateAlignTargetChange}
        onAlignX={onAlignX}
        onAlignY={onAlignY}
        svgWidth={imp.svgWidth}
        svgHeight={imp.svgHeight}
        ratioLocked={ratioLocked}
        currentScaleX={imp.scaleX ?? imp.scale}
        currentScaleY={imp.scaleY ?? imp.scale}
        onUpdate={onUpdate}
        onRatioLockedChange={onRatioLockedChange}
      />

      <TransformControlsSection
        scale={imp.scale}
        rotation={imp.rotation}
        onChangeScale={onChangeScale}
        onChangeRotation={onChangeRotation}
        sharedTransformProps={sharedTransformProps}
      />

      {imp.kind !== "bitmap" && <StrokeOptionsSection imp={imp} onUpdate={onUpdate} />}
      {/* Bitmap imports too: their rendered preview is drawn with the same pen. */}
      <StrokeWidthSection
        strokeWidthMM={imp.strokeWidthMM}
        defaultStrokeWidthMM={DEFAULT_STROKE_WIDTH_MM}
        hairline={imp.strokeHairline ?? false}
        onChangeStrokeWidth={(strokeWidthMM) => onChangeStrokePreview({ strokeWidthMM })}
        onChangeHairline={(strokeHairline) => onChangeStrokePreview({ strokeHairline })}
      />
      {/*
        Not bitmap-excluded: a dot-producing bitmap renderer (e.g. dot
        halftone) synthesizes real hasFill/pointTap paths, and both sections
        already self-gate on those being present — so they stay hidden for
        every other bitmap renderer without a kind check here.
      */}
      <HatchFillSection imp={imp} defaultSpacingMM={DEFAULT_HATCH_SPACING_MM} defaultAngleDeg={DEFAULT_HATCH_ANGLE_DEG} onApplyHatch={onApplyHatch} />
      <PlotPointsSection imp={imp} onUpdate={onUpdate} />
    </>
  );
}
