import { useCallback, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PageSize, PageTemplate } from "../../../../types";
import { Button } from "../../components/ui";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { useModalFocus } from "../../hooks/useModalFocus";
import { formatPageDimensions } from "../../utils/pageSizes";
import { PageSizeForm } from "./PageSizeForm";
import { useCustomPageSizes } from "./useCustomPageSizes";

interface PageSizesDialogProps {
  pageTemplate: PageTemplate | null;
  setPageTemplate: (t: PageTemplate | null) => void;
  onClose: () => void;
}

/** What is waiting on "discard your changes?": choosing another size, or closing. */
type Pending = { kind: "select"; id: string | null } | { kind: "close" };

/**
 * Everything about the user's own page sizes, in one place: the sizes on the
 * left, and a form on the right to create a new one or edit or delete the one
 * picked. It opens on the page the canvas shows when that is a custom size,
 * and on a new size otherwise. A size just created goes onto the canvas.
 */
export function PageSizesDialog({ pageTemplate, setPageTemplate, onClose }: PageSizesDialogProps) {
  const { customPageSizes, isInUse, save, remove } = useCustomPageSizes();
  // null: a new size.
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    customPageSizes.some((s) => s.id === pageTemplate?.sizeId) ? pageTemplate!.sizeId : null,
  );
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [deleting, setDeleting] = useState<PageSize | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const selected = customPageSizes.find((s) => s.id === selectedId);
  const onDirtyChange = useCallback((d: boolean) => setDirty(d), []);

  const run = (action: Pending) => {
    if (action.kind === "close") onClose();
    else {
      setSelectedId(action.id);
      setDirty(false);
      setDeleteError(null);
    }
  };
  /** Does `action`, first asking to discard unsaved changes. */
  const request = (action: Pending) => {
    if (action.kind === "select" && action.id === selectedId) return;
    if (dirty) setPending(action);
    else run(action);
  };

  const { ref, onKeyDown } = useModalFocus<HTMLDivElement>({ onEscape: () => request({ kind: "close" }) });

  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onKeyDown={onKeyDown}
      tabIndex={-1}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="page-sizes-dialog-title"
        className="bg-panel border border-border-ui rounded-lg shadow-2xl w-[720px] h-[420px] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-border-ui">
          <h2 id="page-sizes-dialog-title" className="text-content font-semibold text-base tracking-wide">
            Custom Page Sizes
          </h2>
          <Button variant="ghost" aria-label="Close" className="text-xl leading-none" onClick={() => request({ kind: "close" })}>
            ×
          </Button>
        </div>

        <div className="flex flex-1 min-h-0">
          <div className="w-[380px] border-r border-border-ui flex flex-col min-h-0">
            {/* Stays put while the list below scrolls. */}
            <div className="flex items-center justify-center gap-2 px-3 py-2 border-b border-border-ui">
              <span aria-hidden="true" className="text-xs font-semibold uppercase tracking-wider text-content-faint">
                Add new
              </span>
              <Button
                variant="toggle"
                size="icon-sm"
                aria-label="New page size"
                title="New page size"
                selected={selectedId === null}
                aria-pressed={selectedId === null}
                onClick={() => request({ kind: "select", id: null })}
              >
                <Plus size={14} />
              </Button>
            </div>
            {customPageSizes.length === 0 ? (
              <p className="px-3 py-2 text-xs text-content-faint">No sizes yet. Create one on the right.</p>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <ul aria-label="Your page sizes" className="divide-y divide-border-ui">
                  {customPageSizes.map((size) => {
                    const active = size.id === selectedId;
                    return (
                      <li
                        key={size.id}
                        className={`group flex items-center border-l-2 transition-colors ${
                          active
                            ? "bg-accent/15 border-l-accent text-content"
                            : "border-l-transparent text-content-muted hover:bg-secondary/40 hover:text-content"
                        }`}
                      >
                        <button
                          type="button"
                          aria-current={active ? "true" : undefined}
                          aria-label={`${size.name}, ${formatPageDimensions(size)}`}
                          title={size.name}
                          className="flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 pl-3 pr-1 py-1.5 text-left"
                          onClick={() => request({ kind: "select", id: size.id })}
                        >
                          <span className="min-w-0 truncate text-sm font-semibold">{size.name}</span>
                          <span className="text-right text-xs tabular-nums text-content-faint">
                            {formatPageDimensions(size)}
                          </span>
                        </button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${size.name}`}
                          title="Delete"
                          className={`mr-1 shrink-0 hover:text-red-400 focus-visible:opacity-100 group-hover:opacity-100 ${
                            active ? "opacity-100" : "opacity-40"
                          }`}
                          onClick={() => setDeleting(size)}
                        >
                          <Trash2 size={13} />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="flex-1 p-5 flex flex-col min-w-0">
            <PageSizeForm
              key={selectedId ?? "new"}
              size={selected}
              others={customPageSizes.filter((s) => s.id !== selectedId)}
              onDirtyChange={onDirtyChange}
              onSave={async (fields) => {
                const saved = await save(fields, selected);
                if (!selected) {
                  // A new size goes straight onto the canvas, and is then the one being edited.
                  setPageTemplate({
                    ...pageTemplate,
                    sizeId: saved.id,
                    landscape: pageTemplate?.landscape ?? true,
                    marginMM: pageTemplate?.marginMM ?? 20,
                  });
                  setSelectedId(saved.id);
                }
              }}
            />
            {deleteError && (
              <p role="alert" className="text-xs text-red-400 mt-2">
                {deleteError}
              </p>
            )}
          </div>
        </div>
      </div>

      {pending && (
        <ConfirmDialog
          title="Discard Changes?"
          message={`Your changes to ${selected ? `"${selected.name}"` : "the new page size"} have not been saved.`}
          confirmLabel="Discard"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const action = pending;
            setPending(null);
            run(action);
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Page Size"
          message={
            `Delete the page size "${deleting.name}"?` +
            (isInUse(deleting.id) ? "\n\nIt is the page shown on the canvas now; the canvas will show no page." : "")
          }
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const size = deleting;
            setDeleting(null);
            remove(size.id).then(
              () => {
                setDeleteError(null);
                // The size being edited is gone: start a new one. Edits to
                // another size are left as they are.
                if (size.id === selectedId) run({ kind: "select", id: null });
              },
              (err) => setDeleteError(`Could not delete "${size.name}": ${err instanceof Error ? err.message : String(err)}`),
            );
          }}
        />
      )}
    </div>
  );
}
