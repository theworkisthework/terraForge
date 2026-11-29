import { createContext, useContext } from "react";
import { useAppConfigStore } from "../store/appConfigStore";
import type { LengthUnit } from "../utils/units";

/**
 * Pins the unit for everything inside it, whatever the app-wide setting.
 * Machine setup (the Machine Configuration dialog) is always in mm, including
 * shared pieces it embeds, such as the jog panel in the bed mesh wizard.
 */
export const DisplayUnitOverride = createContext<LengthUnit | null>(null);

/** The unit lengths are shown and typed in: the app-wide setting, unless an
 * enclosing DisplayUnitOverride pins it. */
export function useDisplayUnit(): LengthUnit {
  const override = useContext(DisplayUnitOverride);
  const setting = useAppConfigStore((s) => s.displayUnit);
  return override ?? setting;
}
