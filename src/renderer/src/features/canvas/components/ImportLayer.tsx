import { DEFAULT_STROKE_WIDTH_MM, type SvgImport } from "../../../../../types";
import { BitmapPreviewRasterizer, isInkPathVisible } from "../bitmapPreview/previewRasterizer";
import { HAIRLINE_PX, MM_TO_PX, PAD } from "../constants";

interface ImportLayerProps {
  imp: SvgImport;
  selected: boolean;
  onImportMouseDown: (e: React.MouseEvent, id: string) => void;
  getBedY: (mm: number) => number;
}

export function ImportLayer({
  imp,
  selected,
  onImportMouseDown,
  getBedY,
}: ImportLayerProps) {
  const sX = (imp.scaleX ?? imp.scale) * MM_TO_PX;
  const sY = (imp.scaleY ?? imp.scale) * MM_TO_PX;
  const vbX = imp.viewBoxX ?? 0;
  const vbY = imp.viewBoxY ?? 0;
  const left = PAD + imp.x * MM_TO_PX;
  const top = getBedY(imp.y + imp.svgHeight * (imp.scaleY ?? imp.scale));
  const bboxW = imp.svgWidth * sX;
  const bboxH = imp.svgHeight * sY;

  const cxSvg = left + bboxW / 2;
  const cySvg = top + bboxH / 2;
  const deg = imp.rotation ?? 0;

  // The pen's real width in local units, so the stroke scales with the
  // drawing like the canvas preview's; a hairline is a fixed screen width.
  const mmPerUnit = Math.sqrt(Math.abs((imp.scaleX ?? imp.scale) * (imp.scaleY ?? imp.scale))) || 1;
  // Round ends and corners, like the pen's tip.
  const stroke = {
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...(imp.strokeHairline
      ? { strokeWidth: HAIRLINE_PX, vectorEffect: "non-scaling-stroke" as const }
      : { strokeWidth: (imp.strokeWidthMM ?? DEFAULT_STROKE_WIDTH_MM) / mmPerUnit }),
  };

  const groupTransform = [
    `translate(${cxSvg}, ${cySvg})`,
    `rotate(${deg})`,
    `scale(${sX}, ${sY})`,
    `translate(${-(vbX + imp.svgWidth / 2)}, ${-(vbY + imp.svgHeight / 2)})`,
  ].join(" ");

  return (
    <g>
      <g
        transform={groupTransform}
        onMouseDown={(e) => onImportMouseDown(e, imp.id)}
        onClick={(e) => e.stopPropagation()}
        style={{ cursor: "grab" }}
      >
        {/* Where it can, the canvas overlay draws bitmap imports from
            rasterised images (see previewRasterizer.ts) — stroking a dense
            preview path here made every pan, zoom and drag re-rasterise it.
            This SVG version remains for environments without that support. */}
        {imp.kind === "bitmap" && imp.bitmapDataUrl && !BitmapPreviewRasterizer.isSupported() && (
          <>
            {imp.bitmapSourceVisible !== false && (
              <image
                href={imp.bitmapDataUrl}
                x={vbX}
                y={vbY}
                width={imp.svgWidth}
                height={imp.svgHeight}
                opacity={imp.bitmapOpacity ?? 0.25}
                preserveAspectRatio="none"
              />
            )}
            {imp.bitmapPreviewVisible !== false && imp.paths.length > 0 && (
              // Isolated so blending happens between ink channels (and the
              // page beneath them), not the app's own dark canvas background
              // outside this group.
              //
              // "darken" (component-wise min), not "multiply": where turns
              // merge (a pen wider than their spacing, or hairlines at low
              // zoom) each channel's own coverage approaches ~100% solid
              // colour. "multiply" has no floor — several ~100%-covering
              // channels compound toward black regardless of the actual ink
              // colours (accurate for real overprinted ink, useless as a
              // preview). "darken" can never go below the darkest single ink
              // actually present, so density alone can't blacken the whole
              // preview, while still picking by colour value rather than
              // draw order — which is what actually fixed the original
              // last-one-wins complaint.
              <g style={{ isolation: "isolate" }}>
                {imp.paths
                  .filter((path) => isInkPathVisible(imp, path))
                  .map((path) => (
                    <path
                      key={path.id}
                      d={path.d}
                      fill="none"
                      stroke={path.strokeColor ?? path.sourceColor ?? (selected ? "#60a0ff" : "#3a6aaa")}
                      {...stroke}
                      opacity={imp.bitmapPreviewOpacity ?? 1}
                      style={{ mixBlendMode: "darken" }}
                      pointerEvents="none"
                    />
                  ))}
              </g>
            )}
            {imp.bitmapPreviewVisible !== false && imp.paths.length === 0 && imp.bitmapRendererPath && (
              <path
                d={imp.bitmapRendererPath}
                fill="none"
                stroke={selected ? "#60a0ff" : "#3a6aaa"}
                {...stroke}
                opacity={imp.bitmapPreviewOpacity ?? 1}
                pointerEvents="none"
              />
            )}
          </>
        )}
        <rect
          x={vbX}
          y={vbY}
          width={imp.svgWidth}
          height={imp.svgHeight}
          fill="transparent"
        />
      </g>
    </g>
  );
}
