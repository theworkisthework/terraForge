import type { MachineConfig } from "./index";

/**
 * The machine's page offset (`MachineConfig.pageOffset`), or 0, 0 when it
 * has none or it isn't a usable number.
 */
export function pageOffsetOf(config: Pick<MachineConfig, "pageOffset">): { x: number; y: number } {
  const offset = config.pageOffset;
  return {
    x: offset && Number.isFinite(offset.x) ? offset.x : 0,
    y: offset && Number.isFinite(offset.y) ? offset.y : 0,
  };
}
