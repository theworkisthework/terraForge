import { useId, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Palette,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui";
import {
  GcodePreviewDialog,
  type GcodePreviewFile,
} from "../../../components/GcodePreviewDialog";
import type { GcodeToolpath } from "../../../utils/gcodeParser";
import { estimateDuration, formatBytes } from "../utils/toolpathMetrics";
import { SLIDER_STEPS, sliderToWidth, widthToSlider } from "./StrokeWidthSection";
import { useDisplayUnit } from "../../../hooks/useDisplayUnit";
import { formatLength, rateLabel, unitLabel } from "../../../utils/units";

/**
 * Lucide has no "palette-off" glyph, so overlay the same diagonal slash that
 * EyeOff uses — keeps the colorize toggle visually parallel to show/hide.
 */
function PaletteOff({ size }: { size: number }) {
  return (
    <Palette size={size} aria-hidden="true" data-testid="palette-off-icon">
      <path d="m2 2 20 20" />
    </Palette>
  );
}

interface ToolpathSectionProps {
  toolpath: GcodeToolpath;
  fileName: string;
  /** Where the G-code came from; enables the text preview when present. */
  source?: GcodePreviewFile | null;
  selected: boolean;
  visible: boolean;
  colorized: boolean;
  opacity: number;
  /** Pen width the preview's cuts are drawn at, in mm. */
  penWidthMM: number;
  hairline: boolean;
  isJobActive: boolean;
  fallbackFeedrate: number;
  onToggleSelected: () => void;
  onSetVisible: (visible: boolean) => void;
  onSetColorized: (colorized: boolean) => void;
  onSetOpacity: (opacity: number) => void;
  onSetPenWidthMM: (widthMM: number) => void;
  onSetHairline: (hairline: boolean) => void;
  onClear: () => void;
}

/** The expanded toolpath's stats and preview display controls. */
function ToolpathDetails({
  toolpath,
  duration,
  opacity,
  penWidthMM,
  hairline,
  onSetOpacity,
  onSetPenWidthMM,
  onSetHairline,
}: Pick<
  ToolpathSectionProps,
  "toolpath" | "opacity" | "penWidthMM" | "hairline" | "onSetOpacity" | "onSetPenWidthMM" | "onSetHairline"
> & { duration: string }) {
  const hairlineLabelId = useId();
  const unit = useDisplayUnit();
  // No trailing zeros: "0.5", "0.02".
  const penWidth = String(Number(formatLength(penWidthMM, unit)));
  return (
    <div className="pl-6 pr-3 pb-2 pt-1 border-t border-border-ui/20 space-y-1">
      <div className="flex justify-between text-[10px]">
        <span className="text-content-faint">Size</span>
        <span className="text-content font-mono">
          {formatBytes(toolpath.fileSizeBytes)}
        </span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-content-faint">Lines</span>
        <span className="text-content font-mono">
          {toolpath.lineCount.toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-content-faint">Est. duration</span>
        <span className="text-content font-mono">{duration}</span>
      </div>
      {toolpath.feedrate > 0 && (
        <div className="flex justify-between text-[10px]">
          <span className="text-content-faint">Feedrate</span>
          <span className="text-content font-mono">
            {formatLength(toolpath.feedrate, unit, 0)} {rateLabel(unit)}
          </span>
        </div>
      )}

      {/* Preview-only display settings, kept as compact as the stats above:
          none of them change the G-code itself. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_3rem] items-center gap-x-2 gap-y-1 text-[10px] pt-1">
        <span className="text-content-faint whitespace-nowrap">Opacity</span>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={Math.round(opacity * 100)}
          onChange={(e) => onSetOpacity(Number(e.target.value) / 100)}
          className="min-w-0 accent-accent"
          aria-label="Toolpath opacity"
        />
        <span className="text-content font-mono text-right">
          {Math.round(opacity * 100)}%
        </span>

        <span className={`text-content-faint whitespace-nowrap ${hairline ? "opacity-50" : ""}`}>
          Width
        </span>
        <input
          type="range"
          min={0}
          max={SLIDER_STEPS}
          step={1}
          value={widthToSlider(penWidthMM)}
          aria-valuetext={`${penWidth} ${unitLabel(unit)}`}
          disabled={hairline}
          onChange={(e) => onSetPenWidthMM(sliderToWidth(Number(e.target.value)))}
          className="min-w-0 accent-accent disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Toolpath pen width"
        />
        <span className={`text-content font-mono text-right whitespace-nowrap ${hairline ? "opacity-50" : ""}`}>
          {penWidth}
          {unitLabel(unit)}
        </span>

        <span id={hairlineLabelId} className="text-content-faint whitespace-nowrap">
          Hairline
        </span>
        <button
          className={`col-span-2 justify-self-end relative inline-flex h-3.5 w-6 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors ${
            hairline ? "bg-accent" : "bg-secondary"
          }`}
          role="switch"
          aria-checked={hairline}
          aria-labelledby={hairlineLabelId}
          title="Draw the toolpath as thin lines of constant on-screen width instead of at the pen's width"
          onClick={() => onSetHairline(!hairline)}
        >
          <span
            className={`pointer-events-none inline-block h-2.5 w-2.5 rounded-full bg-white shadow transition-transform mt-px ${
              hairline ? "translate-x-3" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

export function ToolpathSection({
  toolpath,
  fileName,
  source = null,
  selected,
  visible,
  colorized,
  opacity,
  penWidthMM,
  hairline,
  isJobActive,
  fallbackFeedrate,
  onToggleSelected,
  onSetVisible,
  onSetColorized,
  onSetOpacity,
  onSetPenWidthMM,
  onSetHairline,
  onClear,
}: ToolpathSectionProps) {
  const [showPreview, setShowPreview] = useState(false);
  const duration = estimateDuration(toolpath, fallbackFeedrate);

  return (
    <div className="border-b border-border-ui/30">
      <div
        className={`flex items-center gap-1 px-2 py-1.5 cursor-pointer hover:bg-secondary/20 ${selected ? "bg-secondary/20" : ""}`}
        onClick={onToggleSelected}
      >
        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            aria-expanded={selected}
            aria-label={
              selected ? "Collapse toolpath details" : "Expand toolpath details"
            }
            variant="ghost"
            size="icon-xs"
            className="shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelected();
            }}
          >
            {selected ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
          </Button>

          {source ? (
            <Button
              variant="ghost"
              size="icon-xs"
              className="shrink-0"
              title="Preview G-code text"
              aria-label="Preview G-code text"
              onClick={(e) => {
                e.stopPropagation();
                setShowPreview(true);
              }}
            >
              <FileText size={11} />
            </Button>
          ) : (
            <FileText className="shrink-0 text-content-faint" size={11} />
          )}

          <Button
            variant="ghost"
            size="icon-xs"
            className="shrink-0"
            title={
              colorized
                ? "Disable colorized toolpath"
                : "Enable colorized toolpath"
            }
            aria-label={
              colorized
                ? "Disable colorized toolpath"
                : "Enable colorized toolpath"
            }
            onClick={(e) => {
              e.stopPropagation();
              onSetColorized(!colorized);
            }}
          >
            {colorized ? <Palette size={11} /> : <PaletteOff size={11} />}
          </Button>

          <Button
            variant="ghost"
            size="icon-xs"
            className="shrink-0"
            title={visible ? "Hide toolpath" : "Show toolpath"}
            aria-label={visible ? "Hide toolpath" : "Show toolpath"}
            onClick={(e) => {
              e.stopPropagation();
              onSetVisible(!visible);
            }}
          >
            {visible ? <Eye size={11} /> : <EyeOff size={11} />}
          </Button>
        </div>

        <span
          className="flex-1 min-w-0 text-[10px] truncate font-semibold text-content ml-1"
          title={fileName}
        >
          {fileName}
        </span>

        <Button
          variant="ghost"
          size="icon-xs"
          className={`shrink-0 ml-1 ${
            isJobActive ? "opacity-30 cursor-not-allowed" : "hover:text-accent"
          }`}
          title={
            isJobActive
              ? "Cannot clear toolpath while job is running"
              : "Clear toolpath"
          }
          aria-label={
            isJobActive
              ? "Cannot clear toolpath while job is running"
              : "Clear toolpath"
          }
          disabled={isJobActive}
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
        >
          <X size={12} strokeWidth={2.25} />
        </Button>
      </div>

      {selected && (
        <ToolpathDetails
          toolpath={toolpath}
          duration={duration}
          opacity={opacity}
          penWidthMM={penWidthMM}
          hairline={hairline}
          onSetOpacity={onSetOpacity}
          onSetPenWidthMM={onSetPenWidthMM}
          onSetHairline={onSetHairline}
        />
      )}
      {showPreview && source && (
        <GcodePreviewDialog
          file={source}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}
