import { useCallback } from "react";
import type { LayerGroup, SvgImport } from "../../../../../types";

/** The preview stroke settings shared by an import and its siblings. */
export type StrokePreviewChanges = Partial<Pick<SvgImport, "strokeWidthMM" | "strokeHairline">>;

interface UseSyncedStrokePreviewArgs {
  imports: SvgImport[];
  layerGroups: LayerGroup[];
  importGroupId: (importId: string) => string | null;
  updateImport: (importId: string, changes: Partial<SvgImport>) => void;
}

/**
 * Applies a preview stroke change to the import and its siblings: the rest of
 * its group, or every ungrouped import. A group is drawn with one pen, so its
 * imports share a stroke width and preview mode.
 */
export function useSyncedStrokePreview({
  imports,
  layerGroups,
  importGroupId,
  updateImport,
}: UseSyncedStrokePreviewArgs) {
  return useCallback(
    (changedId: string, changes: StrokePreviewChanges) => {
      const groupId = importGroupId(changedId);
      const siblingIds = groupId
        ? (layerGroups.find((group) => group.id === groupId)?.importIds ?? [])
        : imports
            .filter((imp) => importGroupId(imp.id) === null)
            .map((imp) => imp.id);

      for (const id of siblingIds) {
        updateImport(id, changes);
      }
    },
    [imports, layerGroups, importGroupId, updateImport],
  );
}
