import { useShallow } from "zustand/react/shallow";
import { useCanvasStore } from "../../store/canvasStore";
import { roundPageSide, type PageSize } from "../../../../types";
import { newCustomPageSizeId } from "../../utils/pageSizes";

/**
 * The user's custom page sizes, and changes to them that are saved to
 * page-sizes.json straight away. A change shows at once; if saving it fails
 * it is undone and the promise rejects.
 */
export function useCustomPageSizes() {
  const { customPageSizes, setCustomPageSizes, pageTemplate, setPageTemplate } = useCanvasStore(
    useShallow((s) => ({
      customPageSizes: s.customPageSizes,
      setCustomPageSizes: s.setCustomPageSizes,
      pageTemplate: s.pageTemplate,
      setPageTemplate: s.setPageTemplate,
    })),
  );

  const commit = async (next: PageSize[]) => {
    const previous = useCanvasStore.getState().customPageSizes;
    setCustomPageSizes(next);
    try {
      await window.terraForge.config.saveCustomPageSizes(next);
    } catch (err) {
      setCustomPageSizes(previous);
      throw err;
    }
  };

  const current = () => useCanvasStore.getState().customPageSizes;

  return {
    customPageSizes,
    /** Whether the canvas is showing this page size now. */
    isInUse: (id: string) => pageTemplate?.sizeId === id,
    /**
     * Saves a size from the page size dialog — as a new size, or over
     * `existing` — kept portrait and rounded to the micron. Resolves to the
     * size saved.
     */
    save: async (fields: Omit<PageSize, "id">, existing?: PageSize): Promise<PageSize> => {
      const size: PageSize = {
        id: existing?.id ?? newCustomPageSizeId(),
        name: fields.name,
        widthMM: roundPageSide(Math.min(fields.widthMM, fields.heightMM)),
        heightMM: roundPageSide(Math.max(fields.widthMM, fields.heightMM)),
      };
      await commit(
        existing ? current().map((s) => (s.id === size.id ? size : s)) : [...current(), size],
      );
      return size;
    },
    remove: async (id: string) => {
      await commit(current().filter((s) => s.id !== id));
      // The canvas can't keep showing a page that no longer exists.
      if (useCanvasStore.getState().pageTemplate?.sizeId === id) setPageTemplate(null);
    },
  };
}
