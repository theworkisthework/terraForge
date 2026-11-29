import React, { useEffect, useState } from "react";
import { Section } from "../Section";
import {
  CONSOLE_BUFFER_LINES_MAX,
  CONSOLE_BUFFER_LINES_MIN,
  useAppConfigStore,
} from "../../../../store/appConfigStore";
import type { LengthUnit } from "../../../../utils/units";
import type { MachineConfigDialogController } from "../../hooks/useMachineConfigDialogController";

const UNIT_OPTIONS: { unit: LengthUnit; label: string }[] = [
  { unit: "mm", label: "Millimetres (mm)" },
  { unit: "in", label: "Inches (in)" },
];

interface AppTogglesSectionsProps {
  controller: MachineConfigDialogController;
}

/**
 * Lines the console keeps. Typing edits a draft; it is clamped and saved on
 * blur or Enter, so "1000" isn't snapped to the minimum at its first digit.
 */
function ConsoleBufferField({ inputCls }: { inputCls: string }) {
  const consoleBufferLines = useAppConfigStore((s) => s.consoleBufferLines);
  const setConsoleBufferLines = useAppConfigStore((s) => s.setConsoleBufferLines);
  const [draft, setDraft] = useState(String(consoleBufferLines));
  useEffect(() => setDraft(String(consoleBufferLines)), [consoleBufferLines]);

  const commit = () => {
    const n = Number(draft);
    if (draft.trim() === "" || !Number.isFinite(n)) {
      setDraft(String(consoleBufferLines));
      return;
    }
    setConsoleBufferLines(n);
    // The store may clamp to the value it already holds, which wouldn't
    // re-run the effect above; show the clamped value either way.
    setDraft(String(useAppConfigStore.getState().consoleBufferLines));
  };

  return (
    <div className="space-y-1 mt-4">
      <label className="flex items-center gap-3 text-sm text-content">
        Console history
        <span className="w-28">
          <input
            type="number"
            min={CONSOLE_BUFFER_LINES_MIN}
            max={CONSOLE_BUFFER_LINES_MAX}
            step={100}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
            }}
            className={inputCls}
          />
        </span>
        lines
      </label>
      <p className="text-xs text-content-faint">
        How many lines the console keeps (and Copy / Export include) before
        dropping the oldest. {CONSOLE_BUFFER_LINES_MIN.toLocaleString()}–
        {CONSOLE_BUFFER_LINES_MAX.toLocaleString()}.
      </p>
    </div>
  );
}

export function AppTogglesSections({ controller }: AppTogglesSectionsProps) {
  const {
    inputCls,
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

      <Section title="Console">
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

        <ConsoleBufferField inputCls={inputCls} />
      </Section>

      <Section title="Canvas">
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
