import { useEffect, useState } from "react";
import type { PageSize } from "../../../../types";
import { Button, LengthInput } from "../../components/ui";
import { DisplayUnitOverride } from "../../hooks/useDisplayUnit";
import { useAppConfigStore } from "../../store/appConfigStore";
import type { LengthUnit } from "../../utils/units";
import { formatPageDimensions, pageSizeDraftProblem, type PageSizeDraft } from "../../utils/pageSizes";

const inputCls =
  "w-full px-3 py-1.5 text-sm bg-app border border-border-ui rounded-lg text-content " +
  "focus:outline-none focus:border-accent transition-colors";

interface PageSizeFormProps {
  /** The size being edited; absent for a new one. */
  size?: PageSize;
  /** The other custom sizes, whose names this one must not reuse. */
  others: PageSize[];
  /** Saves the form; a rejection is shown in the form. */
  onSave: (fields: Omit<PageSize, "id">) => Promise<void>;
  /** Told whether the form holds changes not yet saved. */
  onDirtyChange: (dirty: boolean) => void;
}

function draftOf(size?: PageSize): PageSizeDraft {
  return { name: size?.name ?? "", widthMM: size?.widthMM, heightMM: size?.heightMM };
}

/**
 * One page size's name, and its width and height in millimetres or inches.
 * Sizes are kept portrait — the toolbar turns the page — so a width larger
 * than the height is swapped on saving.
 */
export function PageSizeForm({ size, others, onSave, onDirtyChange }: PageSizeFormProps) {
  const displayUnit = useAppConfigStore((s) => s.displayUnit);
  const [unit, setUnit] = useState<LengthUnit>(displayUnit);
  const [saved, setSaved] = useState<PageSizeDraft>(() => draftOf(size));
  const [draft, setDraft] = useState<PageSizeDraft>(saved);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  // Only complain once the person has had a go at the fields.
  const [touched, setTouched] = useState(false);

  const dirty =
    draft.name !== saved.name || draft.widthMM !== saved.widthMM || draft.heightMM !== saved.heightMM;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const problem = pageSizeDraftProblem(draft, others);

  const change = (next: Partial<PageSizeDraft>) => {
    setDraft({ ...draft, ...next });
    setJustSaved(false);
    setSaveError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (problem !== null || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const fields = { name: draft.name.trim(), widthMM: draft.widthMM!, heightMM: draft.heightMM! };
      await onSave(fields);
      setSaved(draft);
      setJustSaved(true);
    } catch (err) {
      setSaveError(`Could not save the page size: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  // Not while saving: a new size joins the list before the save finishes, and
  // would then clash with its own name for a moment.
  const status = saveError ?? (touched && !saving ? problem : null);
  const valid = !!draft.widthMM && !!draft.heightMM && draft.widthMM > 0 && draft.heightMM > 0;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 h-full" aria-label={size ? `Edit ${size.name}` : "New page size"}>
      <h3 className="text-sm font-semibold text-content">{size ? "Edit page size" : "New page size"}</h3>

      <label className="block">
        <span className="block text-xs text-content-muted mb-1">Name</span>
        <input
          type="text"
          value={draft.name}
          placeholder="e.g. Sketchbook"
          maxLength={40}
          onChange={(e) => change({ name: e.target.value })}
          onBlur={() => setTouched(true)}
          className={inputCls}
          data-autofocus
        />
      </label>

      <div role="radiogroup" aria-label="Units" className="flex gap-5">
        {(["mm", "in"] as const).map((u) => (
          <label key={u} className="flex items-center gap-2 cursor-pointer text-sm text-content">
            <input
              type="radio"
              name="page-size-unit"
              checked={unit === u}
              onChange={() => setUnit(u)}
              className="accent-accent"
            />
            {u === "mm" ? "Millimetres" : "Inches"}
          </label>
        ))}
      </div>

      <DisplayUnitOverride.Provider value={unit}>
        <div className="flex items-end gap-2">
          <label className="flex-1">
            <span className="block text-xs text-content-muted mb-1">Width ({unit})</span>
            <LengthInput
              aria-label="Width"
              valueMm={draft.widthMM}
              minMm={0}
              stepMm={1}
              onChangeMm={(mm) => change({ widthMM: mm })}
              onClear={() => change({ widthMM: undefined })}
              onBlur={() => setTouched(true)}
              className={inputCls}
            />
          </label>
          <span className="pb-2 text-content-muted">×</span>
          <label className="flex-1">
            <span className="block text-xs text-content-muted mb-1">Height ({unit})</span>
            <LengthInput
              aria-label="Height"
              valueMm={draft.heightMM}
              minMm={0}
              stepMm={1}
              onChangeMm={(mm) => change({ heightMM: mm })}
              onClear={() => change({ heightMM: undefined })}
              onBlur={() => setTouched(true)}
              className={inputCls}
            />
          </label>
        </div>
      </DisplayUnitOverride.Provider>

      {/* Always present, so a message appearing never moves the buttons. */}
      <p role="status" aria-live="polite" className="text-xs min-h-[2.5em] leading-snug">
        {status ? (
          <span className="text-red-400">{status}</span>
        ) : justSaved ? (
          <span className="text-content-muted">Saved.</span>
        ) : valid ? (
          <span className="text-content-faint">{formatPageDimensions(draft as PageSize)}</span>
        ) : (
          <span className="text-content-faint">Portrait or landscape is chosen in the toolbar.</span>
        )}
      </p>

      <div className="flex gap-2 mt-auto">
        <Button
          type="submit"
          variant="primary"
          className="ml-auto"
          disabled={saving || (touched && problem !== null) || (!!size && !dirty)}
        >
          {size ? "Save" : "Create"}
        </Button>
      </div>
    </form>
  );
}
