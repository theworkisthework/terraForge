import React from "react";
import { Section } from "../Section";
import { useAppConfigStore } from "../../../../store/appConfigStore";
import type { LengthUnit } from "../../../../utils/units";
import type { MachineConfigDialogController } from "../../hooks/useMachineConfigDialogController";

const UNIT_OPTIONS: { unit: LengthUnit; label: string }[] = [
  { unit: "mm", label: "Millimetres (mm)" },
  { unit: "in", label: "Inches (in)" },
];

interface AppTogglesSectionsProps {
  controller: MachineConfigDialogController;
}

export function AppTogglesSections({ controller }: AppTogglesSectionsProps) {
  const {
    appConfig,
    handleDebugLoggingChange,
    handleShowConsoleTimestampsChange,
  } = controller;

  const {
    enablePerPathPasses,
    debugLoggingEnabled,
    showConsoleTimestamps,
    showMachineCoordinates,
    respectSvgColorsOnCanvas,
    setEnablePerPathPasses,
    setShowMachineCoordinates,
    setRespectSvgColorsOnCanvas,
  } = appConfig;
  const displayUnit = useAppConfigStore((s) => s.displayUnit);
  const setDisplayUnit = useAppConfigStore((s) => s.setDisplayUnit);

  return (
    <>
      <Section title="Units">
        <div role="radiogroup" aria-label="Display units" className="flex gap-6">
          {UNIT_OPTIONS.map(({ unit, label }) => (
            <label key={unit} className="flex items-center gap-2 cursor-pointer text-sm text-content">
              <input
                type="radio"
                name="display-unit"
                checked={displayUnit === unit}
                onChange={() => setDisplayUnit(unit)}
                className="accent-accent"
              />
              {label}
            </label>
          ))}
        </div>
        <p className="text-xs text-content-faint mt-2">
          The unit for the workspace: rulers, grid, object sizes and positions,
          G-code options, jogging and the position readout. Machine setup (this
          dialog) and G-code itself are always in millimetres. Right-click a
          ruler to switch quickly.
        </p>
      </Section>

      <Section title="G-code Pass Settings">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={enablePerPathPasses}
            onChange={(e) => setEnablePerPathPasses(e.currentTarget.checked)}
            className="mt-0.5 accent-accent"
          />
          <div className="space-y-1">
            <div className="text-sm text-content">
              Enable per-path pass overrides in the Properties panel
            </div>
            <p className="text-xs text-content-faint">
              Off by default. When disabled, pass settings are managed at the
              layer/colour level only.
            </p>
          </div>
        </label>
      </Section>

      <Section title="Logging">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={debugLoggingEnabled}
            onChange={(e) => handleDebugLoggingChange(e.currentTarget.checked)}
            className="mt-0.5 accent-accent"
          />
          <div className="space-y-1">
            <div className="text-sm text-content">
              Enable debug command logging in console
            </div>
            <p className="text-xs text-content-faint">
              Shows low-level command transport details (HTTP endpoint, retries,
              and response preview). Keep off for normal use.
            </p>
          </div>
        </label>
      </Section>

      <Section title="Console Display">
        <label className="flex items-start gap-3 cursor-pointer mb-4">
          <input
            type="checkbox"
            checked={showConsoleTimestamps}
            onChange={(e) =>
              handleShowConsoleTimestampsChange(e.currentTarget.checked)
            }
            className="mt-0.5 accent-accent"
          />
          <div className="space-y-1">
            <div className="text-sm text-content">
              Show date and time on console lines
            </div>
            <p className="text-xs text-content-faint">
              Prefixes each console entry with the local date and time.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={showMachineCoordinates}
            onChange={(e) => setShowMachineCoordinates(e.currentTarget.checked)}
            className="mt-0.5 accent-accent"
          />
          <div className="space-y-1">
            <div className="text-sm text-content">
              Show machine coordinates alongside work coordinates
            </div>
            <p className="text-xs text-content-faint">
              When enabled, machine coordinates (MPos) appear in brackets after
              the work position in the console header.
            </p>
          </div>
        </label>
      </Section>

      <Section title="Canvas Display">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={respectSvgColorsOnCanvas}
            onChange={(e) =>
              setRespectSvgColorsOnCanvas(e.currentTarget.checked)
            }
            className="mt-0.5 accent-accent"
          />
          <div className="space-y-1">
            <div className="text-sm text-content">
              Show imported SVG colours on canvas
            </div>
            <p className="text-xs text-content-faint">
              Uses original SVG path colours in the bed preview only. G-code
              generation remains unchanged.
            </p>
          </div>
        </label>
      </Section>
    </>
  );
}
