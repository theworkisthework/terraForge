/**
 * generate-icons.ts
 *
 * Renders assets/terraForge.svg into the app icons, in terraPen colours:
 *   build/icon.png   — 1024×1024 PNG (Linux, and the window icon)
 *   build/icon.ico   — Windows: 16–256 px, 32-bit PNG entries
 *   build/icon.icns  — macOS: 16–1024 px, on Apple's icon grid
 *
 * Every size is rendered from the vector at that size; nothing is scaled
 * down from a big bitmap. The hatching can't survive being shrunk, so up
 * to 64 px the mark is stroked thick enough for the hatch lines to merge:
 * the same "tf", drawn solid.
 *
 * Run with: npm run generate-icons
 */

import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { Resvg } from "@resvg/resvg-js";

// ── Style ─────────────────────────────────────────────────────────────────────

const TILE_COLOR = "#17321b"; // terraPen shell green
const MARK_COLOR = "#e5f15c"; // terraPen lime
const CANVAS = 1024; // design canvas; every size is drawn from this
const MARK_HEIGHT = 0.7; // mark height as a share of the tile
/** The hatched mark's stroke is never thinner than this, in rendered px. */
const MIN_STROKE_PX = 1.25;
/** Up to this size the mark is drawn solid. */
const SOLID_MAX_PX = 64;
/** Stroke (in artwork units) that merges the hatch lines, about 59 apart. */
const SOLID_STROKE_UNITS = 64;
/** Stroke as a share of the tile at large sizes (matches the old 512 px look). */
const FULL_STROKE_SHARE = 0.0115;

// ── Load the mark ─────────────────────────────────────────────────────────────

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const source = readFileSync(join(root, "assets", "terraForge.svg"), "utf-8");
const fullPath = /\sd="([^"]+)"/.exec(source)?.[1];
if (!fullPath) throw new Error("No path found in assets/terraForge.svg");

const viewBox = /viewBox="([^"]+)"/.exec(source)![1].split(/\s+/).map(Number);
// Stroke-tight bounds of the artwork, from the path's own coordinates.
const ART = { x: 6, y: 14, w: 654, h: 1184 };

// ── Compose ───────────────────────────────────────────────────────────────────


/**
 * The icon at `size` px. `inset` is the tile's margin as a share of the
 * canvas (macOS icons sit inside a transparent margin; Windows/Linux fill it).
 */
function iconSvg(size: number, inset: number): string {
  const solid = size <= SOLID_MAX_PX;
  const tile = CANVAS * (1 - 2 * inset);
  const tileXY = CANVAS * inset;
  const radius = tile * 0.225;

  // Small sizes fill more of the tile: there's no room to spare.
  const share = solid ? 0.74 : MARK_HEIGHT;
  const scale = (tile * share) / ART.h;
  const tx = CANVAS / 2 - (ART.x + ART.w / 2) * scale;
  const ty = CANVAS / 2 - (ART.y + ART.h / 2) * scale;

  // Stroke width in canvas units for a rendered width in px.
  const pxToUnits = CANVAS / size / scale;
  const stroke = solid
    ? SOLID_STROKE_UNITS
    : Math.max(MIN_STROKE_PX * pxToUnits, (FULL_STROKE_SHARE * tile) / scale);
  const mark = `<path d="${fullPath}" fill="none" stroke="${MARK_COLOR}" stroke-width="${stroke.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}" viewBox="0 0 ${CANVAS} ${CANVAS}">
  <rect x="${tileXY}" y="${tileXY}" width="${tile}" height="${tile}" rx="${radius}" fill="${TILE_COLOR}"/>
  <g transform="translate(${tx} ${ty}) scale(${scale})">${mark}</g>
</svg>`;
}

function render(size: number, inset = 0): Buffer {
  const resvg = new Resvg(iconSvg(size, inset), { fitTo: { mode: "width", value: size } });
  return Buffer.from(resvg.render().asPng());
}

// ── Containers ────────────────────────────────────────────────────────────────

/** ICO with one 32-bit PNG entry per size (Windows Vista and later). */
function ico(sizes: number[]): Buffer {
  const images = sizes.map((size) => ({ size, png: render(size) }));
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, n) => {
    const entry = 6 + 16 * n;
    header.writeUInt8(size >= 256 ? 0 : size, entry); // 0 means 256
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2); // no palette
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.png)]);
}

/**
 * ICNS with PNG entries. macOS icons sit on Apple's grid: an 824 px tile
 * in a 1024 px canvas, centred.
 */
function icns(): Buffer {
  const MAC_INSET = 100 / 1024;
  const entries: [string, number][] = [
    ["icp4", 16],
    ["icp5", 32],
    ["ic11", 32], // 16@2x
    ["icp6", 64],
    ["ic12", 64], // 32@2x
    ["ic07", 128],
    ["ic08", 256],
    ["ic13", 256], // 128@2x
    ["ic09", 512],
    ["ic14", 512], // 256@2x
    ["ic10", 1024], // 512@2x
  ];
  const chunks = entries.map(([type, size]) => {
    const png = render(size, MAC_INSET);
    const head = Buffer.alloc(8);
    head.write(type, 0, "ascii");
    head.writeUInt32BE(png.length + 8, 4);
    return Buffer.concat([head, png]);
  });
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(8);
  head.write("icns", 0, "ascii");
  head.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([head, body]);
}

// ── Write ─────────────────────────────────────────────────────────────────────

if (viewBox[2] < ART.x + ART.w || viewBox[3] < ART.y + ART.h) {
  throw new Error("assets/terraForge.svg has changed size; update ART");
}

const buildDir = join(root, "build");
mkdirSync(buildDir, { recursive: true });

writeFileSync(join(buildDir, "icon.png"), render(1024));
console.log("✔ build/icon.png  (1024×1024)");

const icoSizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
writeFileSync(join(buildDir, "icon.ico"), ico(icoSizes));
console.log(`✔ build/icon.ico  (${icoSizes.join(", ")})`);

writeFileSync(join(buildDir, "icon.icns"), icns());
console.log("✔ build/icon.icns (16–1024, Apple grid)");

// A preview sheet of every Windows size, for checking by eye.
if (process.argv.includes("--preview")) {
  const out = process.argv[process.argv.indexOf("--preview") + 1];
  let x = 8;
  const parts = icoSizes.map((size) => {
    const part = `<image x="${x}" y="8" width="${size}" height="${size}" href="data:image/png;base64,${render(size).toString("base64")}"/>`;
    x += size + 8;
    return part;
  });
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${x}" height="272"><rect width="100%" height="100%" fill="#f3f3f3"/>${parts.join("")}</svg>`;
  writeFileSync(out, new Resvg(sheet).render().asPng());
  console.log(`✔ preview ${out}`);
}

console.log("\nDone. Icons written to build/");
