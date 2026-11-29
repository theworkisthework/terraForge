import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Check } from "lucide-react";
import { MM_TO_PX, PAD, RULER_W } from "../constants";
import type { Vp } from "../types";
import { useAppConfigStore } from "../../../store/appConfigStore";
import { MM_PER_INCH, type LengthUnit } from "../../../utils/units";

type Origin = "bottom-left" | "top-left" | "bottom-right" | "top-right" | "center";

interface RulerOverlayProps {
  vp: Vp;
  bedW: number;
  bedH: number;
  origin: Origin;
  containerW: number;
  containerH: number;
}

const TICK_COL = "var(--tf-border)";
const LABEL_COL = "var(--tf-text-muted)";
const ORIGIN_COL = "var(--tf-accent)";
const BG = "var(--tf-bg-app)";
const FONT = 9;
const MAJOR_LEN = Math.round(RULER_W * 0.4);
const MINOR_LEN = Math.round(RULER_W * 0.2);

/** Major and minor tick spacing, in the ruler's unit, for a zoom: finer as
 * it zooms in. Inches divide in halves, quarters, eighths and sixteenths, as
 * on a tape measure or cutting mat; the binary fractions are also exact in
 * floating point, so the major test below never misses. */
const TICK_STEPS: Record<
  LengthUnit,
  { steps: [minPxPerUnit: number, major: number, minor: number][]; last: [number, number] }
> = {
  mm: {
    steps: [
      [30, 5, 1],
      [12, 10, 2],
      [6, 20, 5],
      [2, 50, 10],
      [0.8, 100, 20],
    ],
    last: [200, 50],
  },
  in: {
    steps: [
      [400, 1, 1 / 16],
      [200, 1, 1 / 8],
      [100, 1, 1 / 4],
      [50, 1, 1 / 2],
      [25, 2, 1 / 2],
      [12, 6, 1],
      [6, 12, 2],
    ],
    last: [24, 6],
  },
};
export function tickSpacing(pxPerUnit: number, unit: LengthUnit = "mm"): [number, number] {
  const { steps, last } = TICK_STEPS[unit];
  const step = steps.find(([min]) => pxPerUnit >= min);
  return step ? [step[1], step[2]] : last;
}

/** Every minor tick between two positions, within the bed (all in the
 * ruler's unit). Counted in whole minors, so no rounding error builds up. */
function makeTicks(a: number, b: number, minor: number, min: number, max: number): number[] {
  const lo = Math.ceil(Math.min(a, b) / minor);
  const hi = Math.floor(Math.max(a, b) / minor);
  const out: number[] = [];
  for (let i = lo; i <= hi; i++) {
    const v = i * minor;
    if (v >= min && v <= max) out.push(v);
  }
  return out;
}

/** Machine millimetres ↔ screen pixels for this origin and viewport. */
function rulerMapping(vp: Vp, bedW: number, bedH: number, origin: Origin) {
  const isBottom = origin === "bottom-left" || origin === "bottom-right";
  const isRight = origin === "bottom-right" || origin === "top-right";
  const isCenter = origin === "center";
  const toScreen = (pan: number, canvasMm: number) => pan + (PAD + canvasMm * MM_TO_PX) * vp.zoom;
  const toCanvasMm = (pan: number, screen: number) => ((screen - pan) / vp.zoom - PAD) / MM_TO_PX;
  return {
    isBottom,
    isRight,
    isCenter,
    mmToSx: (mm: number) => toScreen(vp.panX, isCenter ? bedW / 2 + mm : isRight ? bedW - mm : mm),
    mmToSy: (mm: number) => toScreen(vp.panY, isCenter ? bedH / 2 - mm : isBottom ? bedH - mm : mm),
    sxToMm: (sx: number) => {
      const raw = toCanvasMm(vp.panX, sx);
      return isCenter ? raw - bedW / 2 : isRight ? bedW - raw : raw;
    },
    syToMm: (sy: number) => {
      const raw = toCanvasMm(vp.panY, sy);
      return isCenter ? bedH / 2 - raw : isBottom ? bedH - raw : raw;
    },
  };
}

/** One axis's ticks and labels: a tick at each position (in the ruler's
 * unit), labelled at majors, drawn in the accent colour at the origin. */
function RulerTicks({
  axis,
  ticks,
  toScreen,
  visible,
  major,
  sep,
  tickDir,
  labelPos,
}: {
  axis: "x" | "y";
  ticks: number[];
  toScreen: (v: number) => number;
  visible: (screen: number) => boolean;
  major: number;
  sep: number;
  tickDir: number;
  labelPos: number;
}) {
  return (
    <>
      {ticks.map((v) => {
        const at = toScreen(v);
        if (!visible(at)) return null;
        const isMajor = v % major === 0;
        const tLen = isMajor ? MAJOR_LEN : MINOR_LEN;
        const col = v === 0 ? ORIGIN_COL : TICK_COL;
        const [lx, ly] = axis === "x" ? [at, labelPos] : [labelPos, at];
        return (
          <g key={`r${axis}-${v}`}>
            {axis === "x" ? (
              <line x1={at} y1={sep} x2={at} y2={sep + tickDir * tLen} stroke={col} strokeWidth={0.5} />
            ) : (
              <line x1={sep} y1={at} x2={sep + tickDir * tLen} y2={at} stroke={col} strokeWidth={0.5} />
            )}
            {isMajor && (
              <text
                transform={axis === "y" ? `rotate(-90, ${lx}, ${ly})` : undefined}
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={v === 0 ? ORIGIN_COL : LABEL_COL}
                fontSize={FONT}
                fontFamily="monospace"
              >
                {v}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

/** Event handlers for the ruler strips, which take a right-click (for the
 * unit menu) and nothing else: every other event falls through to the canvas
 * as before. */
function useRulerUnitMenu() {
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const stripEvents = {
    pointerEvents: "auto" as const,
    onMouseDown: (e: ReactMouseEvent) => {
      // Right-button drags pan the canvas; on a ruler, right-click is the menu.
      if (e.button === 2) e.stopPropagation();
    },
    onContextMenu: (e: ReactMouseEvent<SVGRectElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const box = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
      setMenuAt({ x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) });
    },
  };
  return { menuAt, closeMenu: () => setMenuAt(null), stripEvents };
}

type StripEvents = ReturnType<typeof useRulerUnitMenu>["stripEvents"];

/** The square where the rulers meet, labelled with their unit. */
function RulerCorner({ x, y, unit, events }: { x: number; y: number; unit: LengthUnit; events: StripEvents }) {
  return (
    <>
      <rect x={x} y={y} width={RULER_W} height={RULER_W} fill={BG} {...events} />
      <text
        x={x + RULER_W / 2}
        y={y + RULER_W / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={LABEL_COL}
        fontSize={FONT}
        fontFamily="monospace"
      >
        {unit}
      </text>
    </>
  );
}

export function RulerOverlay({ vp, bedW, bedH, origin, containerW, containerH }: RulerOverlayProps) {
  const R = RULER_W;
  const unit = useAppConfigStore((s) => s.displayUnit);
  const { menuAt, closeMenu, stripEvents } = useRulerUnitMenu();
  const { isBottom, isRight, isCenter, mmToSx, mmToSy, sxToMm, syToMm } = rulerMapping(vp, bedW, bedH, origin);
  // The ticks are worked out in the ruler's unit and placed through mm.
  const mmPerUnit = unit === "in" ? MM_PER_INCH : 1;
  const [major, minor] = tickSpacing(vp.zoom * MM_TO_PX * mmPerUnit, unit);
  const uToSx = (v: number) => mmToSx(v * mmPerUnit);
  const uToSy = (v: number) => mmToSy(v * mmPerUnit);
  // The x ruler runs along the bottom for bottom and centre origins, else
  // the top; the y ruler along the right for right origins, else the left.
  const xAtBottom = isBottom || isCenter;

  const xSepY = xAtBottom ? containerH - R : R;
  const ySepX = isRight ? containerW - R : R;
  const yStripTopY = xAtBottom ? 0 : R;
  const yStripBotY = xAtBottom ? containerH - R : containerH;
  const xTickEdge = isRight ? containerW - R : containerW;
  const xSepX1 = isRight ? 0 : R;
  const xSepX2 = isRight ? containerW - R : containerW;
  const halfW = isCenter ? bedW / 2 : 0;
  const halfH = isCenter ? bedH / 2 : 0;
  const xTicks = makeTicks(
    sxToMm(R) / mmPerUnit,
    sxToMm(xTickEdge) / mmPerUnit,
    minor,
    -halfW / mmPerUnit,
    (isCenter ? halfW : bedW) / mmPerUnit,
  );
  const yTicks = makeTicks(
    syToMm(yStripTopY) / mmPerUnit,
    syToMm(yStripBotY) / mmPerUnit,
    minor,
    -halfH / mmPerUnit,
    (isCenter ? halfH : bedH) / mmPerUnit,
  );

  const originSx = mmToSx(0);
  const originSy = mmToSy(0);
  const originVisible = originSx >= R && originSx <= containerW - R && originSy >= yStripTopY && originSy <= yStripBotY;

  const cornerX = isRight ? containerW - R : 0;
  const cornerY = xAtBottom ? containerH - R : 0;

  return (
    <>
      <svg
        style={{
          position: "absolute",
          inset: 0,
          width: containerW,
          height: containerH,
          overflow: "hidden",
          zIndex: 15,
        }}
        pointerEvents="none"
      >
        <rect
          data-testid="ruler-x"
          x={xSepX1}
          y={cornerY}
          width={xSepX2 - xSepX1}
          height={R}
          fill={BG}
          {...stripEvents}
        />
        <rect
          data-testid="ruler-y"
          x={cornerX}
          y={yStripTopY}
          width={R}
          height={yStripBotY - yStripTopY}
          fill={BG}
          {...stripEvents}
        />
        <RulerCorner x={cornerX} y={cornerY} unit={unit} events={stripEvents} />

        <line x1={xSepX1} y1={xSepY} x2={xSepX2} y2={xSepY} stroke={TICK_COL} strokeWidth={0.5} />
        <line x1={ySepX} y1={yStripTopY} x2={ySepX} y2={yStripBotY} stroke={TICK_COL} strokeWidth={0.5} />

        <RulerTicks
          axis="x"
          ticks={xTicks}
          toScreen={uToSx}
          visible={(sx) => sx >= R && sx <= xTickEdge}
          major={major}
          sep={xSepY}
          tickDir={xAtBottom ? 1 : -1}
          labelPos={xAtBottom ? containerH - R / 2 : R / 2}
        />
        <RulerTicks
          axis="y"
          ticks={yTicks}
          toScreen={uToSy}
          visible={(sy) => sy >= yStripTopY && sy <= yStripBotY}
          major={major}
          sep={ySepX}
          tickDir={isRight ? 1 : -1}
          labelPos={isRight ? containerW - R / 2 : R / 2}
        />

        {originVisible && (
          <circle data-testid="origin-marker" cx={originSx} cy={originSy} r={3} fill={ORIGIN_COL} opacity={0.9} />
        )}
      </svg>
      {menuAt && (
        <RulerUnitMenu x={menuAt.x} y={menuAt.y} containerW={containerW} containerH={containerH} onClose={closeMenu} />
      )}
    </>
  );
}

const MENU_W = 128;
const MENU_H = 56;
const UNIT_CHOICES: { unit: LengthUnit; label: string }[] = [
  { unit: "mm", label: "Millimetres" },
  { unit: "in", label: "Inches" },
];

/** The rulers' right-click menu: the app-wide display unit. */
function RulerUnitMenu({
  x,
  y,
  containerW,
  containerH,
  onClose,
}: {
  x: number;
  y: number;
  containerW: number;
  containerH: number;
  onClose: () => void;
}) {
  const unit = useAppConfigStore((s) => s.displayUnit);
  const setDisplayUnit = useAppConfigStore((s) => s.setDisplayUnit);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Kept inside the canvas, whichever edge the ruler is on.
  const left = Math.max(0, Math.min(x, containerW - MENU_W));
  const top = Math.max(0, Math.min(y, containerH - MENU_H));
  return (
    <>
      <div
        className="absolute inset-0 z-30"
        onMouseDown={(e) => {
          e.stopPropagation();
          onClose();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
      />
      <div
        role="menu"
        aria-label="Ruler units"
        className="absolute z-40 bg-panel border border-border-ui rounded shadow-xl py-0.5"
        style={{ left, top, width: MENU_W }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {UNIT_CHOICES.map((choice) => {
          const active = choice.unit === unit;
          return (
            <button
              key={choice.unit}
              role="menuitemradio"
              aria-checked={active}
              className={`flex w-full items-center gap-1.5 px-2 py-1 text-left text-xs transition-colors ${
                active ? "text-content bg-secondary" : "text-content-muted hover:text-content hover:bg-secondary/50"
              }`}
              onClick={() => {
                setDisplayUnit(choice.unit);
                onClose();
              }}
            >
              <Check size={12} className={`shrink-0 ${active ? "" : "invisible"}`} />
              <span>{choice.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
