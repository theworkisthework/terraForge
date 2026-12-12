import { useState } from "react";
import { AlertTriangle, Crosshair, Info } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useCanvasStore } from "../../../../store/canvasStore";
import { bedFrameFor, pageOffsetMM } from "../../../../utils/pagePlacement";
import { pageOffsetOf } from "../../../../../../types/pageOffset";
import { Button } from "../../../ui";
import { Tooltip } from "../../../Tooltip";
import { Field } from "../Field";
import { Section } from "../Section";
import type { MachineConfigDialogController } from "../../hooks/useMachineConfigDialogController";

interface Props {
  controller: MachineConfigDialogController;
}

/** Slack for rounding when checking the page fits on the bed. */
const FIT_TOLERANCE_MM = 0.01;

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Where the paper sits on the bed. Moving the page here, rather than
 * setting X0 Y0 at the paper, keeps X0 Y0 at the homed position — where
 * the bed mesh was calibrated — so the mesh stays lined up with the bed.
 *
 * Editable while the machine is connected (like the ink stations), so the
 * pen can be jogged to the paper and its position taken.
 */
export function MachinePagePositionSection({ controller }: Props) {
  const { form, change, inputCls, machineStore, selectedId, isNew } = controller;
  const { connected, activeConfigId, status } = machineStore;
  const offset = pageOffsetOf(form);
  const isCenter = form.origin === "center";

  const setOffset = (patch: Partial<{ x: number; y: number }>) =>
    change({ pageOffset: { ...offset, ...patch } });

  const captureBlocker = !connected
    ? "Connect to this machine to take the pen's position."
    : isNew || selectedId !== activeConfigId
      ? "You're connected to a different machine. Select the connected machine's profile."
      : !status
        ? "Waiting for the machine to report its position."
        : null;
  const capture = () => {
    if (!status) return;
    change({ pageOffset: { x: round2(status.wpos.x), y: round2(status.wpos.y) } });
  };

  const fit = usePageFit(form.origin, form.bedWidth, form.bedHeight, offset);

  return (
    <Section title="Page Position">
      <p className="text-xs text-content-faint">
        {isCenter
          ? "How far the centre of the paper is from X0 Y0, along the machine's axes."
          : "How far the corner of the paper nearest X0 Y0 is from X0 Y0, along the machine's axes."}{" "}
        With the page placed here, X0 Y0 can stay at the homed position, so a bed
        mesh calibrated from there still lines up with the bed.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Page X (mm)">
          <OffsetInput
            label="Page X (mm)"
            value={offset.x}
            onCommit={(x) => setOffset({ x })}
            className={inputCls}
          />
        </Field>
        <Field label="Page Y (mm)">
          <OffsetInput
            label="Page Y (mm)"
            value={offset.y}
            onCommit={(y) => setOffset({ y })}
            className={inputCls}
          />
        </Field>
      </div>
      <div className="flex items-start gap-3">
        <Tooltip
          text={
            captureBlocker ??
            (isCenter
              ? "Jog the pen to the centre of the paper, then take its position"
              : "Jog the pen to the paper's corner nearest X0 Y0, then take its position")
          }
          className="shrink-0"
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={capture}
            disabled={!!captureBlocker}
            icon={<Crosshair size={12} />}
          >
            Use pen position
          </Button>
        </Tooltip>
        {/* Always one line, so the section doesn't move as values change. */}
        <p
          className={`flex items-start gap-1.5 text-xs ${fit.fits ? "text-content-muted" : "text-amber-300"}`}
          role={fit.fits ? undefined : "alert"}
        >
          {fit.fits ? (
            <Info size={13} className="shrink-0 mt-px" />
          ) : (
            <AlertTriangle size={13} className="shrink-0 mt-px text-amber-400" />
          )}
          <span>{fit.message}</span>
        </p>
      </div>
    </Section>
  );
}

/**
 * A number input that keeps what is being typed (a lone "-", say) until it
 * is a number, and only then commits it. Shows the committed value again
 * when it loses focus.
 */
function OffsetInput({
  label,
  value,
  onCommit,
  className,
}: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  className: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      aria-label={label}
      value={draft ?? String(value)}
      step={0.1}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const next = Number(raw);
        if (raw.trim() !== "" && Number.isFinite(next)) onCommit(next);
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
}

/** Whether the page shown on the canvas fits on the bed at `offset`. */
function usePageFit(
  origin: Parameters<typeof bedFrameFor>[0],
  bedW: number,
  bedH: number,
  offset: { x: number; y: number },
): { fits: boolean; message: string } {
  const { pageTemplate, pageSizes } = useCanvasStore(
    useShallow((s) => ({ pageTemplate: s.pageTemplate, pageSizes: s.pageSizes })),
  );
  const size = pageTemplate ? pageSizes.find((ps) => ps.id === pageTemplate.sizeId) : null;
  if (!pageTemplate || !size) {
    return { fits: true, message: "No page is shown on the canvas to check against the bed." };
  }
  const pageW = pageTemplate.landscape ? size.heightMM : size.widthMM;
  const pageH = pageTemplate.landscape ? size.widthMM : size.heightMM;
  const near = pageOffsetMM(bedFrameFor(origin, bedW, bedH, offset), pageW, pageH);
  const fits =
    near.x >= -FIT_TOLERANCE_MM &&
    near.y >= -FIT_TOLERANCE_MM &&
    near.x + pageW <= bedW + FIT_TOLERANCE_MM &&
    near.y + pageH <= bedH + FIT_TOLERANCE_MM;
  const name = `${size.name} ${pageTemplate.landscape ? "landscape" : "portrait"}`;
  return fits
    ? { fits, message: `${name} fits on the bed here.` }
    : { fits, message: `${name} runs past the edge of the bed here.` };
}
