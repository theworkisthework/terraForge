import { useState } from "react";
import { PenLine } from "lucide-react";
import type { PageTemplate } from "../../../../types";
import { Button } from "../ui";
import { PageSizesDialog } from "../../features/page-sizes/PageSizesDialog";

interface PageSizeEditButtonProps {
  pageTemplate: PageTemplate | null;
  setPageTemplate: (t: PageTemplate | null) => void;
}

/** The toolbar's pencil: opens the Custom Page Sizes dialog, to create, edit and delete the user's own sizes. */
export function PageSizeEditButton({ pageTemplate, setPageTemplate }: PageSizeEditButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        size="icon-sm"
        onClick={() => setOpen(true)}
        aria-label="Edit page sizes"
        title="Create and edit your own page sizes"
      >
        <PenLine size={12} />
      </Button>

      {open && (
        <PageSizesDialog
          pageTemplate={pageTemplate}
          setPageTemplate={setPageTemplate}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
