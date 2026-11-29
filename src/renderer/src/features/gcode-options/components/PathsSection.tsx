import type { GcodePrefs } from "../gcodePrefs";
import { LengthInput } from "../../../components/ui";
import { useDisplayUnit } from "../../../hooks/useDisplayUnit";
import { unitLabel } from "../../../utils/units";
import { OptionSection } from "./optionControls";
import { Badge } from "../../../components/Badge";

interface PathsSectionProps {
  open: boolean;
  showHeader?: boolean;
  prefs: GcodePrefs;
  onToggleOpen: () => void;
  onTogglePref: (key: keyof GcodePrefs) => void;
  onPathDirectionModeChange: (mode: GcodePrefs["pathDirectionMode"]) => void;
  onJoinToleranceChange: (value: string) => void;
}

export function PathsSection({
  open,
  showHeader = true,
  prefs,
  onToggleOpen,
  onTogglePref,
  onPathDirectionModeChange,
  onJoinToleranceChange,
}: PathsSectionProps) {
  const unit = useDisplayUnit();
  return (
    <OptionSection title="Paths" open={open} showHeader={showHeader} onToggleOpen={onToggleOpen}>
      <label className="flex items-start gap-3 cursor-pointer select-none">
        <input
          type="checkbox"
          aria-label="Optimise paths"
          className="mt-0.5 accent-accent cursor-pointer"
          checked={prefs.optimise}
          onChange={() => onTogglePref("optimise")}
        />
        <div>
          <div className="text-sm text-content font-medium">Optimise paths</div>
          <div className="text-xs text-content-muted mt-0.5">
            Reorder subpaths with a nearest-neighbour algorithm to minimise
            total rapid-travel distance between strokes.
          </div>
        </div>
      </label>

      <div
        className={`ml-6 -mt-2 flex flex-col gap-2 ${prefs.optimise ? "opacity-100" : "opacity-40 pointer-events-none"}`}
      >
        <div className="text-xs text-content-muted">Path direction</div>
        <label className="flex items-start gap-2 cursor-pointer select-none">
          <input
            type="radio"
            name="path-direction-mode"
            aria-label="Minimize travel by reversing paths"
            className="mt-0.5 accent-accent cursor-pointer"
            checked={prefs.pathDirectionMode === "minimize-travel"}
            onChange={() => onPathDirectionModeChange("minimize-travel")}
            disabled={!prefs.optimise}
          />
          <div>
            <div className="text-xs text-content">
              Minimize travel by reversing paths
            </div>
            <div className="text-[11px] text-content-muted">
              Allows optimisation to reverse a path when that shortens rapid
              moves.
            </div>
          </div>
        </label>
        <label className="flex items-start gap-2 cursor-pointer select-none">
          <input
            type="radio"
            name="path-direction-mode"
            aria-label="Respect source path direction"
            className="mt-0.5 accent-accent cursor-pointer"
            checked={prefs.pathDirectionMode === "respect"}
            onChange={() => onPathDirectionModeChange("respect")}
            disabled={!prefs.optimise}
          />
          <div>
            <div className="text-xs text-content">
              Respect source path direction
            </div>
            <div className="text-[11px] text-content-muted">
              Keeps each path in its original direction during optimisation.
            </div>
          </div>
        </label>
      </div>

      <div className="flex items-start gap-3 select-none">
        <input
          type="checkbox"
          aria-label="Join nearby paths"
          className="mt-0.5 accent-accent cursor-pointer flex-shrink-0"
          checked={prefs.joinPaths}
          onChange={() => onTogglePref("joinPaths")}
          id="join-paths-cb"
        />
        <div className="flex-1 min-w-0">
          <label
            htmlFor="join-paths-cb"
            className="cursor-pointer flex items-center gap-2 flex-wrap"
          >
            <span className="text-sm text-content font-medium">
              Join nearby paths
            </span>
            <Badge variant="warning">Experimental</Badge>
          </label>
          <div className="text-xs text-content-muted mt-0.5">
            skipping pen up/down between nearly-touching strokes.
          </div>
          <div
            className={`flex items-center gap-2 mt-2 transition-opacity ${prefs.joinPaths ? "opacity-100" : "opacity-30 pointer-events-none"}`}
          >
            <label className="text-xs text-content-muted whitespace-nowrap">
              Tolerance
            </label>
            <LengthInput
              minMm={0.01}
              maxMm={10}
              stepMm={0.05}
              valueMm={prefs.joinTolerance}
              onChangeMm={(mm) => onJoinToleranceChange(String(mm))}
              disabled={!prefs.joinPaths}
              className="w-20 px-2 py-0.5 text-xs rounded bg-secondary border border-secondary-hover text-content focus:outline-none focus:border-accent"
            />
            <span className="text-xs text-content-muted">{unitLabel(unit)}</span>
          </div>
        </div>
      </div>
    </OptionSection>
  );
}
