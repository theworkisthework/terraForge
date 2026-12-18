// ─── Machine Configuration ────────────────────────────────────────────────────

export type ConnectionType = "wifi" | "usb";
export type OriginType =
  | "bottom-left"
  | "top-left"
  | "bottom-right"
  | "top-right"
  | "center";
export type PenType =
  | "solenoid-hardware"
  | "solenoid-software"
  | "servo"
  | "stepper";
export type PassMode = "repeat" | "backtrack" | "penLift";

export function isSolenoidPenType(
  penType: PenType,
): penType is "solenoid-hardware" | "solenoid-software" {
  return penType === "solenoid-hardware" || penType === "solenoid-software";
}

export interface MachineConnection {
  type: ConnectionType;
  host?: string;
  port?: number;
  /**
   * WebSocket port override.
   * - Leave unset for FluidNC 4.x: WebSocket shares the HTTP port (default 80).
   * - Set to 81 for older ESP3D-based FluidNC firmware (separate WS port).
   */
  wsPort?: number;
  serialPath?: string;
}

export interface MachineConfig {
  id: string;
  name: string;
  bedWidth: number; // mm
  bedHeight: number; // mm
  origin: OriginType;
  penType: PenType;
  penUpCommand: string;
  penDownCommand: string;
  /** Invert relative Z jog direction for jog panel pen up/down buttons. */
  invertZJogControls?: boolean;
  /**
   * Height (mm) of a block the pen can be zeroed on instead of the paper.
   * Zero Z in puck mode sets the current Z to this height, so the paper
   * stays at Z0 without the pen touching it. Absent when no puck is used.
   */
  puckHeightMM?: number;
  /** Delay after pen-down before XY motion begins (milliseconds). */
  penDownDelayMs: number;
  /** Delay after pen-up before rapid travel begins (milliseconds). */
  penUpDelayMs: number;
  /** Speed for jog panel commands ($J moves). mm/min. */
  jogSpeed: number;
  /** Default drawing feedrate emitted in generated G-code (F word). mm/min. */
  drawSpeed: number;
  connection: MachineConnection;
  /**
   * Where the page sits on the bed, in mm along the machine's X and Y axes:
   * how far its corner nearest X0 Y0 is from X0 Y0, or for a centre origin
   * how far its centre is from X0 Y0. Lets X0 Y0 stay at the homed
   * position (where the bed mesh was calibrated) while the paper sits
   * elsewhere. Absent means 0, 0: the page in the origin's corner, or
   * centred on the bed.
   */
  pageOffset?: { x: number; y: number };
  bedMesh?: BedMesh;
  bedMeshEnabled?: boolean;
  /**
   * Where this machine's pen is primed and wiped, or its brush dipped and
   * washed, in machine coordinates. Absent until first edited: the defaults
   * (DEFAULT_INK_SERVICE_STATIONS) then apply.
   */
  inkServiceStations?: InkServiceStation[];
}

export interface AppConfig {
  /** Enables verbose debug command transport logs in the console panel. */
  debugLoggingEnabled: boolean;
  /** Shows a local date/time prefix for each console line. */
  showConsoleTimestamps: boolean;
}

export interface BedMeshPoint {
  x: number;
  y: number;
  z: number;
}

export interface BedMesh {
  version: 1;
  name: string;
  xPoints: number;
  yPoints: number;
  /** Minimum coordinate in the same work-coordinate frame as generated jobs. */
  xMinMM?: number;
  yMinMM?: number;
  widthMM: number;
  heightMM: number;
  points: BedMeshPoint[];
  createdAt: string;
  /**
   * The machine position (WCO) of work X0 Y0 when the mesh was calibrated
   * from the homed position. The mesh is only right while X0 Y0 stays
   * there; absent for meshes calibrated from a jogged origin, whose machine
   * position isn't repeatable.
   */
  workOffsetMM?: { x: number; y: number };
}

export interface VinylCuttingSettings {
  enabled: boolean;
  bladeOffsetMM: number;
  cornerAngleThresholdDeg: number;
  microJogMagnitudeMM: number;
}

export interface VinylWeedBorderSettings {
  enabled: boolean;
  marginMM: number;
}

export type InkServiceMode = "prime-wipe" | "brush-dip";
export type InkServiceStationType = "prime" | "wipe" | "dip" | "wash";
export type InkServicePattern = "back-forth" | "circular";

export interface InkServicePrimeAction {
  kind: "prime-press";
  /** Relative plunge depth per press (mm). */
  zDepthMM: number;
  /** Number of press cycles to run at the station. */
  pressCount: number;
}

export interface InkServiceBrushMotionAction {
  kind: "brush-motion";
  /** Relative plunge depth for the dip motion (mm). */
  zDepthMM: number;
  pattern: InkServicePattern;
  repetitions: number;
  /** Pattern amplitude in mm (radius for circular, half-stroke for back-forth). */
  distanceMM: number;
}

export type InkServiceStationAction =
  | InkServicePrimeAction
  | InkServiceBrushMotionAction;

export interface InkServiceStation {
  id: string;
  name: string;
  type: InkServiceStationType;
  x: number;
  y: number;
  /** Contact dwell time in milliseconds after pen-down at this station. */
  dwellMs: number;
  /** Optional station color label (used for brush dip trays). */
  color?: string;
  /** Optional motion recipe performed at this station. */
  action?: InkServiceStationAction;
  enabled?: boolean;
}

export interface InkServiceSettings {
  mode: InkServiceMode;
  /** Trigger service moves when rapid-travel distance crosses this threshold (mm). */
  triggerTravelMM: number;
  /** Optional trigger jitter as +/- percent, e.g. 10 = +/-10%. */
  triggerJitterPct?: number;
  stations: InkServiceStation[];
  /** For brush mode: randomise dip station selection instead of cycling. */
  randomizeDipStation?: boolean;
  /** For brush mode: include wash station periodically when available. */
  includeWashMove?: boolean;
  /** For brush mode: perform wash after every N dips (minimum 1). */
  washEveryNDips?: number;
  /** Optional mapping from SVG layer id/name to a dip station id. */
  layerDipStations?: Record<string, string>;
}

export const DEFAULT_INK_SERVICE_STATIONS: InkServiceStation[] = [
  {
    id: "prime",
    name: "Prime",
    type: "prime",
    x: 10,
    y: 10,
    dwellMs: 600,
    action: {
      kind: "prime-press",
      zDepthMM: 1,
      pressCount: 3,
    },
    enabled: true,
  },
  {
    id: "wipe",
    name: "Wipe",
    type: "wipe",
    x: 24,
    y: 10,
    dwellMs: 350,
    enabled: true,
  },
  {
    id: "dip-black",
    name: "Dip Black",
    type: "dip",
    x: 38,
    y: 10,
    dwellMs: 500,
    color: "black",
    action: {
      kind: "brush-motion",
      zDepthMM: 2,
      pattern: "back-forth",
      repetitions: 3,
      distanceMM: 2,
    },
    enabled: false,
  },
  {
    id: "wash",
    name: "Wash",
    type: "wash",
    x: 52,
    y: 10,
    dwellMs: 900,
    action: {
      kind: "brush-motion",
      zDepthMM: 2,
      pattern: "circular",
      repetitions: 2,
      distanceMM: 2,
    },
    enabled: true,
  },
];

// ─── Pass Configuration ──────────────────────────────────────────────────────

/**
 * Configuration for multiple passes per path.
 * - `repeat`: Draw path start→end, repeat n times from the same start point
 * - `backtrack`: Draw forward, then backward (trace back) without lifting pen, repeat as one cycle
 * - `penLift`: Like repeat, but lift pen between each pass (to prime pens, etc.)
 */
export interface PassConfig {
  /** Number of times to repeat the path (1 = single pass, default) */
  passCount: number;
  /** How to handle the passes: repeat, backtrack, or penLift */
  passMode: PassMode;
}

// ─── Vector / Canvas Objects ─────────────────────────────────────────────────

export interface VectorObject {
  id: string;
  /** Original SVG source markup for this object */
  svgSource: string;
  /** Flattened absolute path data (d attribute) */
  path: string;
  /** Optional point-tap source coordinate in SVG user units. */
  pointTap?: { x: number; y: number };
  /** Position on the bed in mm from the configured origin */
  x: number;
  y: number;
  /** Uniform scale factor (1 = 100%) */
  scale: number;
  /**
   * Non-uniform scale overrides.  When set (ratio lock off) these take
   * precedence over `scale` for the relevant axis.  Absent = uniform scale.
   */
  scaleX?: number;
  scaleY?: number;
  /** Rotation in degrees */
  rotation: number;
  visible: boolean;
  /** Original bounding box in SVG user units */
  originalWidth: number;
  originalHeight: number;
  /** SVG viewBox origin offsets for paths not normalised to (0,0). */
  viewBoxX?: number;
  viewBoxY?: number;
  /** Layer / group name from source SVG */
  layer?: string;
  /** Name of the import this object came from. Prefixes per-colour G-code files. */
  importName?: string;
  /** Source fill color for color-based G-code batching (e.g. '#FF0000', 'black'). */
  sourceColor?: string;
  /**
   * A human name for `sourceColor` when one is known — a separated bitmap
   * ink's ("Cyan", or a custom swatch's label). Names per-colour G-code files.
   */
  colorName?: string;
  /** Number of times to repeat this path (default 1). */
  passCount?: number;
  /** How to handle multiple passes: repeat, backtrack, or penLift (default 'repeat'). */
  passMode?: PassMode;
}

// ─── SVG Import Model ─────────────────────────────────────────────────────────

/** A single path element extracted from an imported SVG file */
export interface SvgPath {
  id: string;
  /** Path d-string in the SVG's user-unit coordinate space */
  d: string;
  /** Original element outerHTML (preserved for G-code worker) */
  svgSource: string;
  visible: boolean;
  /** Human-readable display name for this path */
  label?: string;
  /** Id of the `SvgLayer` (within the parent `SvgImport.layers`) that this path
   *  belongs to, or undefined for paths not inside a detected layer group. */
  layer?: string;
  /** Whether the original shape had a visible fill colour (used to regenerate hatch) */
  hasFill?: boolean;
  /** Resolved fill color from SVG (e.g. '#FF0000', 'black', 'rgb(255,0,0)').
   *  Set only if hasFill is true; used for color-based path grouping. */
  fillColor?: string;
  /** Resolved visible source stroke color from SVG, normalized when available. */
  strokeColor?: string;
  /** Effective visual source color for grouping (prefers fill, falls back to stroke). */
  sourceColor?: string;
  /** True when the source SVG had an explicit visible stroke after style resolution. */
  sourceOutlineVisible?: boolean;
  /** Whether the outline should be plotted. False for shapes with no visible stroke.
   *  The path geometry is still retained for hatch-fill computation. */
  outlineVisible?: boolean;
  /** User toggle for this path's outline visibility. Defaults to true. */
  strokeEnabled?: boolean;
  /** User toggle for this path's fill visibility (controls hatch rendering).
   *  When false the fill/hatch is hidden but the stroke remains visible.
   *  Controlled by fill-color group toggles in the Properties Panel. */
  fillEnabled?: boolean;
  /** Per-path override to generate an outline even when source stroke is absent. */
  generatedStrokeEnabled?: boolean;
  /** Hatch-fill line d-strings synthesised from this path's fill at import time.
   *  Rendered and emitted for G-code alongside the outline.  Toggled as a unit
   *  with the parent path's `visible` flag. */
  hatchLines?: string[];
  /** Optional point-tap coordinate in SVG user units (after source transforms). */
  pointTap?: { x: number; y: number };
  /** Number of times to repeat this path (default 1). */
  passCount?: number;
  /** How to handle multiple passes: repeat, backtrack, or penLift (default 'repeat'). */
  passMode?: PassMode;
}

/** A logical sub-layer within an imported SVG (e.g. an Inkscape layer group). */
export interface SvgLayer {
  /** Matches the HTML `id` of the source `<g>` element */
  id: string;
  /** Human-readable label (from `inkscape:label`, element id, or class) */
  name: string;
  /** Whether paths in this layer are currently visible on the canvas */
  visible: boolean;
}

/** Default hatch spacing in mm — used on import and as the UI default. */
export const DEFAULT_HATCH_SPACING_MM = 2;
/** Default hatch angle in degrees — used on import and as the UI default. */
export const DEFAULT_HATCH_ANGLE_DEG = 45;
/** Default stroke width in mm — used on import and as the UI default. */
export const DEFAULT_STROKE_WIDTH_MM = 0.5;
/** Narrowest stroke width that can be set, in mm — finer than any real pen, but never zero. */
export const MIN_STROKE_WIDTH_MM = 0.01;
/** Widest stroke width that can be set, in mm — room for large markers and brushes. */
export const MAX_STROKE_WIDTH_MM = 100;

/**
 * Ceiling on the path data a renderer may return.
 *
 * Sized from measurement rather than intuition. A renderer that anchors its
 * detail to the pen (0.1mm, below which nothing can appear on paper) produces
 * output proportional to the drawing, not to any source image: roughly 3.4
 * million points and 46MB for a metre-wide plot at 1mm line spacing. That is
 * a legitimate drawing, so the ceiling has to sit above it — an earlier 16MB
 * limit rejected work a plotter can genuinely do.
 *
 * What it still guards is memory. The finished path is cloned across the
 * sandbox, host and renderer processes, so the transient cost is a few times
 * this number; a runaway renderer producing gigabytes has to be stopped
 * before it gets that far. Enforced inside the sandbox, so an absurd string is
 * never transported, and again when the result enters the document.
 */
export const MAX_BITMAP_RENDERER_PATH_LENGTH = 64 * 1024 * 1024;

/**
 * Settings bag for a bitmap renderer. The field set and value types are owned
 * by the renderer's own schema (see `BitmapRendererDefinition.fields`), not by
 * this type — different renderers use different keys.
 */
export type BitmapRendererSettings = Record<string, number | boolean | string>;

/**
 * Tone data covering a renderer's output area, one byte per output unit
 * (0 = black/full ink, 255 = white/none). Produced by decoding a source
 * bitmap today; a renderer that needs no source never receives one.
 */
export interface RendererSource {
  width: number;
  height: number;
  values: Uint8Array;
}

/**
 * Everything a renderer is given for a single render.
 *
 * Passed as one object rather than positional arguments so that the set can
 * grow without breaking existing plugins, and so a renderer that ignores the
 * source — a generator producing geometry from its settings alone — reads
 * naturally rather than having to accept and discard a first argument.
 *
 * Coordinates are in "output units": whatever space the returned path data is
 * expressed in. For a bitmap renderer an output unit is one source pixel, so
 * `width`/`height` match the image; `scale` converts to millimetres either way.
 */
export interface RendererContext {
  /** Width of the output area, in output units. */
  width: number;
  /** Height of the output area, in output units. */
  height: number;
  /** Millimetres per output unit — use this to convert mm-denominated settings. */
  scale: number;
  /** Values for the controls this renderer declared in its manifest. */
  settings: BitmapRendererSettings;
  /** Tone data over the output area, when a source image is driving this render. */
  source?: RendererSource;
  /**
   * Present when this render is one ink of a colour separation: which ink,
   * of how many. When `offset` is true, the renderer should shift its
   * pattern by an amount that depends on `index` — rotating it, or moving it
   * by a fraction of its spacing — so each ink's lines or dots fall beside
   * the others' rather than on top of them, as print screens are set at
   * different angles. When false, every ink is meant to share one pattern.
   */
  ink?: RendererInk;
}

/** Which ink of a colour separation a render is for — see `RendererContext.ink`. */
export interface RendererInk {
  /** 0-based position of this ink among the separation's inks. */
  index: number;
  count: number;
  label: string;
  /** CSS colour of the ink. */
  color: string;
  /** Whether to offset this ink's pattern from the others'. */
  offset: boolean;
}

/**
 * One independent closed shape — a halftone dot, a stipple — meant to be
 * filled or plotted as a single pen tap on its own, rather than drawn as part
 * of a continuous stroke.
 */
export interface RendererDot {
  /** The dot's closed outline, in output units. */
  d: string;
  /** Where a single pen tap for this dot lands — normally its centre. */
  x: number;
  y: number;
}

/** One named, coloured layer of a renderer's output. */
export interface RendererLayer {
  /** Stroked path data, in output units. May be omitted for a layer of dots only. */
  d?: string;
  /** Independent dots, each fillable and tappable on its own. */
  dots?: RendererDot[];
  /** Name for this layer — an ink, a pen, a pass. */
  label?: string;
  /** Suggested stroke colour, as a CSS colour string. */
  color?: string;
}

/** The full form of a render's result, for when a bare path is not enough. */
export interface RendererResult {
  layers: RendererLayer[];
  /**
   * Short notes for the user about this render — e.g. that output was cut
   * short at a size limit — shown under the renderer's controls.
   */
  warnings?: string[];
}

/**
 * What a renderer returns: a single path; several labelled layers, when it
 * wants to drive more than one pen itself; or a full `RendererResult`, to
 * return dots or warnings. A bare string stays valid because it is the
 * overwhelmingly common case and nothing should have to wrap it.
 */
export type RendererOutput = string | RendererLayer[] | RendererResult;

/**
 * A render's source image on its way to a plugin. Every image has an id, and
 * its pixels travel only when the receiving side may not have them yet: an
 * image is megabytes, most re-renders change only settings, and copying it
 * across processes costs about as much as many renders do. `values` may be
 * left out once an image has been sent; whoever holds it looks it up by id.
 */
export interface PluginSourceRef {
  id: string;
  width: number;
  height: number;
  values?: Uint8Array;
}

/** A `RendererContext` as it crosses into the main process — see `PluginSourceRef`. */
export type PluginRenderContext = Omit<RendererContext, "source"> & { source?: PluginSourceRef };

export type PluginRenderResult =
  | { status: "ok"; output: RendererOutput }
  /** The context named a source by id that the main process does not hold. */
  | { status: "source-missing" };

/**
 * Icon identifiers a renderer's field schema can reference. The properties
 * panel owns the mapping onto actual icon components, so renderer modules
 * (including external plugins) stay free of any UI/React dependency.
 */
export const BITMAP_RENDERER_ICON_NAMES = [
  "rotate-cw",
  "rotate-ccw",
  "arrow-left-right",
  "arrow-up-down",
  "flip-horizontal",
  "flip-vertical",
] as const;

/**
 * Kept as a runtime list so manifest validation and the properties panel's
 * icon table are checked against the same source — a name that exists in one
 * but not the other is a type error rather than a blank control at runtime.
 */
export type BitmapRendererIconName = (typeof BITMAP_RENDERER_ICON_NAMES)[number];

interface BitmapRendererFieldBase {
  /** Key into the renderer's settings bag. */
  key: string;
  /** Visible field label, e.g. "Spacing (mm)". */
  label: string;
  /** Accessible name for the control; falls back to `label` when omitted. */
  ariaLabel?: string;
}

/** A quick-nudge button shown alongside a number field, e.g. a rotate step. */
export interface BitmapRendererNumberPreset {
  label: string;
  ariaLabel?: string;
  icon?: BitmapRendererIconName;
  /** Added to the field's current value when the preset button is clicked (clamped to min/max). */
  delta: number;
}

export interface BitmapRendererNumberFieldSchema extends BitmapRendererFieldBase {
  type: "number";
  /** Visual widget for the value; defaults to a plain number input. */
  control?: "input" | "slider";
  min: number;
  max: number;
  step: number;
  presets?: BitmapRendererNumberPreset[];
  /**
   * The value is a length in mm (and min, max, step and preset deltas are
   * too). The field is then shown and typed in the app's display unit, mm or
   * inches, and its label gets the unit: write "Spacing", not "Spacing (mm)".
   */
  length?: boolean;
}

export interface BitmapRendererBooleanFieldSchema extends BitmapRendererFieldBase {
  type: "boolean";
}

export interface BitmapRendererSelectOption {
  value: string;
  label: string;
  icon?: BitmapRendererIconName;
}

export interface BitmapRendererSelectFieldSchema extends BitmapRendererFieldBase {
  type: "select";
  /** Visual widget for the choice; defaults to a dropdown. "icon-buttons" renders
   * `options` as a row of toggle buttons — e.g. a horizontal/vertical switch. */
  control?: "dropdown" | "icon-buttons";
  options: BitmapRendererSelectOption[];
}

/** Describes one control a renderer wants surfaced in the properties panel. */
export type BitmapRendererFieldSchema =
  | BitmapRendererNumberFieldSchema
  | BitmapRendererBooleanFieldSchema
  | BitmapRendererSelectFieldSchema;

/**
 * Metadata for an externally-installed renderer plugin, as discovered
 * from its manifest.json — deliberately excludes the plugin's entry file path
 * and any executable code; only main-process code ever resolves those.
 */
export interface RendererPluginManifest {
  id: string;
  label: string;
  apiVersion: number;
  defaults: BitmapRendererSettings;
  fields: BitmapRendererFieldSchema[];
  /** Per-render timeout in ms before the plugin's host process is killed and restarted. */
  renderTimeoutMs?: number;
  /**
   * Whether this renderer needs a source image. "required" (the default) is a
   * bitmap renderer, which cannot run without one. "none" is a generator that
   * synthesises geometry from its settings alone. "optional" is a generator
   * that will use a source to modulate itself when given one.
   *
   * Declared rather than inferred so the app can tell, without executing any
   * plugin code, which renderers may be offered where no image exists.
   */
  source?: "required" | "optional" | "none";
  /**
   * Whether the renderer shifts each separated ink's pattern when
   * `ink.offset` is true. The "Offset each ink" option is only shown for
   * renderers that declare it, since for any other it would do nothing.
   */
  inkOffset?: boolean;
  /**
   * Set by the app at discovery, never read from manifest.json: a hash of
   * the plugin's source files, so a drawing rendered with an older copy of
   * the plugin can be recognised as such. Absent when the source could not
   * be read.
   */
  sourceHash?: string;
}

/** One imported SVG file, treated as a positioned group on the bed */
export interface SvgImport {
  id: string;
  /** Display name — defaults to filename without extension */
  name: string;
  paths: SvgPath[];
  /** Absent for legacy SVG imports. Bitmap imports retain the same transform model. */
  kind?: "svg" | "bitmap";
  /** Embedded original bitmap, kept in layouts so they are portable. */
  bitmapDataUrl?: string;
  bitmapMimeType?: string;
  /** The bitmap renderer that produced `bitmapRendererPath`. */
  bitmapRendererId?: string;
  bitmapRendererSettings?: BitmapRendererSettings;
  /** Persisted renderer output in bitmap pixel coordinates, used for preview and G-code. */
  bitmapRendererPath?: string;
  /**
   * Fingerprint of the inputs that produced the stored output (see
   * `bitmapRenderSignature`). Lets the panel skip re-rendering a bitmap whose
   * settings have not changed, including after a layout is reopened.
   */
  bitmapRenderSignature?: string;
  /**
   * Which version of the renderer (and of the shared pipeline around it)
   * produced the stored output — see `bitmapRendererStamp`. Kept apart from
   * `bitmapRenderSignature` on purpose: changed *settings* re-render
   * automatically, but changed renderer *code* must not silently alter
   * geometry the user has already seen, so it is offered as a re-render
   * instead.
   */
  bitmapRendererVersion?: string;
  /**
   * Tone shaping applied to the source before any renderer runs (see
   * `toneAdjust.ts`). Absent until the user first edits tone; until then an
   * older drawing's renderer-level `autoLevels`/`contrast` settings apply.
   */
  bitmapTone?: { autoLevels?: boolean; contrast?: number; smoothingMM?: number };
  /** Notes the renderer reported about the stored output (see `RendererResult.warnings`). */
  bitmapRenderWarnings?: string[];
  /** Source scale used to convert renderer controls in mm into bitmap pixels. */
  bitmapBaseScale?: number;
  /** Opacity of the source image below the generated preview. */
  bitmapOpacity?: number;
  /** Whether the source image is shown below the generated preview. */
  bitmapSourceVisible?: boolean;
  /** Opacity of the generated renderer preview on the canvas. */
  bitmapPreviewOpacity?: number;
  /** Whether the generated renderer preview is shown on the canvas. */
  bitmapPreviewVisible?: boolean;
  /**
   * How to break this bitmap's colour into separate ink layers before
   * rendering. "none" (default) is today's single-renderer-output behavior;
   * any other mode fans the same renderer out across multiple ink channels
   * and populates `paths` with one synthesized path per ink (see
   * BitmapRendererDefinition/colourSeparation.ts).
   */
  /**
   * How a bitmap is split into ink layers. "rgb" is red, green and blue
   * light inks on dark paper; "rgb-white" the same pens on white paper.
   */
  bitmapSeparationMode?: "none" | "rgb" | "rgb-white" | "cmy" | "cmyk" | "custom";
  /**
   * Whether each ink's pattern is offset from the others' (see
   * `RendererContext.ink`). Absent means on; false stacks every ink on one
   * shared pattern.
   */
  bitmapSeparationOffset?: boolean;
  /** Custom palette swatches, used only when bitmapSeparationMode is "custom". */
  bitmapSeparationPalette?: { label: string; color: string }[];
  /** Position of the SVG's bottom-left corner on the bed (mm) */
  x: number;
  y: number;
  /** Uniform scale factor (SVG user units → mm).  Used for both axes when
   *  scaleX / scaleY are absent (ratio locked). */
  scale: number;
  /**
   * Per-axis scale overrides — only set when ratio lock is OFF.
   * When present these replace `scale` for the respective axis so that
   * W and H can be set independently.  Drag-to-resize handles always
   * restore uniform scale.
   */
  scaleX?: number;
  scaleY?: number;
  rotation: number;
  visible: boolean;
  /** SVG viewBox dimensions in user units */
  svgWidth: number;
  svgHeight: number;
  /** ViewBox origin (for SVGs with non-zero viewBox x/y offset) */
  viewBoxX: number;
  viewBoxY: number;
  /** Per-import hatch fill settings (override the global GcodePrefs defaults).
   *  Optional at creation — `addImport` fills in defaults if absent. */
  hatchEnabled?: boolean;
  hatchSpacingMM?: number;
  hatchAngleDeg?: number;
  /** Import-level default toggle for stroke outlines. Defaults to true. */
  strokeEnabled?: boolean;
  /** Import-level toggle to emit point taps for paths carrying `pointTap` metadata. */
  plotPointsEnabled?: boolean;
  /** Import-level toggle to generate outlines for source paths with no stroke. */
  generatedStrokeForNoStroke?: boolean;
  /** Preview stroke width in mm — controls how thick paths appear on the canvas.
   *  Does not affect G-code output. Defaults to DEFAULT_STROKE_WIDTH_MM. */
  strokeWidthMM?: number;
  /** Preview as constant-width hairlines instead of at `strokeWidthMM` — for
   *  checking geometry on dense imports, where true-width lines merge. Does
   *  not affect G-code output. Defaults to false. */
  strokeHairline?: boolean;
  /** Logical layers detected from the source SVG (e.g. Inkscape sub-layers).
   *  Each `SvgPath.layer` is the `id` of its containing `SvgLayer`.
   *  Absent for SVGs with no detectable layer groups. */
  layers?: SvgLayer[];
}

// ─── Page Templates ──────────────────────────────────────────────────────────

/** A named paper/page size definition. Dimensions are in portrait orientation. */
export interface PageSize {
  id: string;
  name: string;
  /** Width in portrait orientation (mm) */
  widthMM: number;
  /** Height in portrait orientation (mm) */
  heightMM: number;
  /** The heading a built-in size is listed under. Custom sizes have none. */
  group?: string;
}

/** The active page template overlay shown on the canvas. */
export interface PageTemplate {
  /** Matches PageSize.id */
  sizeId: string;
  landscape: boolean;
  /** Margin in mm drawn as a second inset overlay inside the page boundary. */
  marginMM: number;
  /**
   * The paper's colour, as CSS hex — shown on the canvas, and what colour
   * separation unmixes inks against. Absent means white.
   */
  paperColor?: string;
  /**
   * The pen drawn with, as CSS hex: the preview colour of everything without
   * an ink colour of its own (SVG paths, unseparated bitmaps) while a page is
   * shown. Absent means black.
   */
  penColor?: string;
}

/** Inches to mm, for the imperial sizes below. */
const IN = 25.4;

/**
 * The page sizes terraForge always offers, by group. Custom sizes (Settings →
 * Application → Page Sizes) are listed alongside them. Ids are stable: saved
 * layouts refer to a page by id.
 */
export const BUILT_IN_PAGE_SIZES: PageSize[] = [
  { id: "a0", name: "A0", widthMM: 841, heightMM: 1189, group: "ISO A" },
  { id: "a1", name: "A1", widthMM: 594, heightMM: 841, group: "ISO A" },
  { id: "a2", name: "A2", widthMM: 420, heightMM: 594, group: "ISO A" },
  { id: "a3", name: "A3", widthMM: 297, heightMM: 420, group: "ISO A" },
  { id: "a4", name: "A4", widthMM: 210, heightMM: 297, group: "ISO A" },
  { id: "a5", name: "A5", widthMM: 148, heightMM: 210, group: "ISO A" },
  { id: "a6", name: "A6", widthMM: 105, heightMM: 148, group: "ISO A" },
  { id: "a7", name: "A7", widthMM: 74, heightMM: 105, group: "ISO A" },
  { id: "sra0", name: "SRA0", widthMM: 900, heightMM: 1280, group: "ISO SRA" },
  { id: "sra1", name: "SRA1", widthMM: 640, heightMM: 900, group: "ISO SRA" },
  { id: "sra2", name: "SRA2", widthMM: 450, heightMM: 640, group: "ISO SRA" },
  { id: "sra3", name: "SRA3", widthMM: 320, heightMM: 450, group: "ISO SRA" },
  { id: "sra4", name: "SRA4", widthMM: 225, heightMM: 320, group: "ISO SRA" },
  { id: "b3", name: "B3", widthMM: 353, heightMM: 500, group: "ISO B" },
  { id: "b4", name: "B4", widthMM: 250, heightMM: 353, group: "ISO B" },
  { id: "b5", name: "B5", widthMM: 176, heightMM: 250, group: "ISO B" },
  { id: "b6", name: "B6", widthMM: 125, heightMM: 176, group: "ISO B" },
  { id: "letter", name: "Letter", widthMM: 215.9, heightMM: 279.4, group: "US" },
  { id: "legal", name: "Legal", widthMM: 215.9, heightMM: 355.6, group: "US" },
  { id: "tabloid", name: "Tabloid", widthMM: 279.4, heightMM: 431.8, group: "US" },
  { id: "half-letter", name: "Half Letter", widthMM: 5.5 * IN, heightMM: 8.5 * IN, group: "US" },
  { id: "executive", name: "Executive", widthMM: 7.25 * IN, heightMM: 10.5 * IN, group: "US" },
  { id: "ansi-c", name: "ANSI C", widthMM: 17 * IN, heightMM: 22 * IN, group: "US" },
  { id: "in-3x5", name: "3×5 in", widthMM: 3 * IN, heightMM: 5 * IN, group: "Photo & card" },
  { id: "in-4x6", name: "4×6 in", widthMM: 4 * IN, heightMM: 6 * IN, group: "Photo & card" },
  { id: "in-5x7", name: "5×7 in", widthMM: 5 * IN, heightMM: 7 * IN, group: "Photo & card" },
  { id: "in-5x8", name: "5×8 in", widthMM: 5 * IN, heightMM: 8 * IN, group: "Photo & card" },
  { id: "in-8x10", name: "8×10 in", widthMM: 8 * IN, heightMM: 10 * IN, group: "Photo & card" },
  { id: "in-9x12", name: "9×12 in", widthMM: 9 * IN, heightMM: 12 * IN, group: "Art paper" },
  { id: "in-11x14", name: "11×14 in", widthMM: 11 * IN, heightMM: 14 * IN, group: "Art paper" },
  { id: "in-12x12", name: "12×12 in", widthMM: 12 * IN, heightMM: 12 * IN, group: "Art paper" },
  { id: "in-12x18", name: "12×18 in", widthMM: 12 * IN, heightMM: 18 * IN, group: "Art paper" },
  { id: "in-18x24", name: "18×24 in", widthMM: 18 * IN, heightMM: 24 * IN, group: "Art paper" },
  { id: "postcard-a6", name: "A6 (EU/UK)", widthMM: 105, heightMM: 148, group: "Postcards" },
  { id: "postcard-3.5x5", name: "3.5×5 in", widthMM: 3.5 * IN, heightMM: 5 * IN, group: "Postcards" },
  { id: "postcard-4x6", name: "4×6 in", widthMM: 4 * IN, heightMM: 6 * IN, group: "Postcards" },
  { id: "postcard-4.25x6", name: "4.25×6 in", widthMM: 4.25 * IN, heightMM: 6 * IN, group: "Postcards" },
  { id: "postcard-5x7", name: "5×7 in", widthMM: 5 * IN, heightMM: 7 * IN, group: "Postcards" },
  { id: "postcard-6x9", name: "6×9 in", widthMM: 6 * IN, heightMM: 9 * IN, group: "Postcards" },
  { id: "postcard-6x11", name: "6×11 in", widthMM: 6 * IN, heightMM: 11 * IN, group: "Postcards" },
  { id: "env-dl", name: "DL", widthMM: 110, heightMM: 220, group: "Envelopes" },
  { id: "env-c4", name: "C4", widthMM: 229, heightMM: 324, group: "Envelopes" },
  { id: "env-c5", name: "C5", widthMM: 162, heightMM: 229, group: "Envelopes" },
  { id: "env-c6", name: "C6", widthMM: 114, heightMM: 162, group: "Envelopes" },
  { id: "env-10", name: "#10", widthMM: 4.125 * IN, heightMM: 9.5 * IN, group: "Envelopes" },
];

/** The heading custom page sizes are listed under. */
export const CUSTOM_PAGE_SIZE_GROUP = "Custom";

/**
 * Every page size on offer: the user's custom sizes, then the built-ins. A
 * custom size with a built-in's id takes that built-in's place (so a page
 * size file from before built-ins and custom sizes were kept apart, which
 * held edited copies of the built-ins, keeps its edits).
 */
export function mergePageSizes(custom: PageSize[]): PageSize[] {
  const customIds = new Set(custom.map((size) => size.id));
  return [
    ...custom.map((size) => ({ ...size, group: CUSTOM_PAGE_SIZE_GROUP })),
    ...BUILT_IN_PAGE_SIZES.filter((size) => !customIds.has(size.id)),
  ];
}

/** Largest page side accepted, in mm: well past any pen plotter's bed. */
export const MAX_PAGE_SIDE_MM = 5000;

/** A page side in mm to the micron, as typed: 6 × 25.4 is 152.4, not 152.39999999999998. */
export function roundPageSide(mm: number): number {
  return Math.round(mm * 1000) / 1000;
}

/** Whether two lengths in mm are the same page side (to a hundredth). */
function sameSide(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

/**
 * Custom page sizes as read from page-sizes.json or sent to be saved: the
 * usable entries, each id once, without the copies of built-in sizes the file
 * used to be seeded with. Dimensions are stored portrait (width ≤ height).
 */
export function normalizeCustomPageSizes(value: unknown): PageSize[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const sizes: PageSize[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const { id, name, widthMM, heightMM } = entry as Record<string, unknown>;
    if (typeof id !== "string" || id === "" || seen.has(id)) continue;
    if (typeof name !== "string" || name.trim() === "") continue;
    if (typeof widthMM !== "number" || typeof heightMM !== "number") continue;
    if (!(widthMM > 0 && heightMM > 0 && widthMM <= MAX_PAGE_SIDE_MM && heightMM <= MAX_PAGE_SIDE_MM)) continue;
    const builtIn = BUILT_IN_PAGE_SIZES.find((size) => size.id === id);
    if (
      builtIn &&
      builtIn.name === name &&
      sameSide(builtIn.widthMM, widthMM) &&
      sameSide(builtIn.heightMM, heightMM)
    )
      continue;
    seen.add(id);
    sizes.push({
      id,
      name: name.trim(),
      widthMM: roundPageSide(Math.min(widthMM, heightMM)),
      heightMM: roundPageSide(Math.max(widthMM, heightMM)),
    });
  }
  return sizes;
}

// ─── Canvas Layout ──────────────────────────────────────────────────────────────

/** Serialised canvas layout — saved/loaded as .tforge JSON. */
export interface CanvasLayout {
  /** Format version — increment if the schema changes in a breaking way. */
  tfVersion: number;
  savedAt: string;
  imports: SvgImport[];
  /** Layer groups — optional for backward compatibility with older layout files. */
  layerGroups?: LayerGroup[];
  /** Active page template — optional for backward compatibility. */
  pageTemplate?: PageTemplate | null;
}

// ─── Layer Groups ────────────────────────────────────────────────────────────

/**
 * A named, coloured collection of SvgImport objects for multi-pen plotting.
 * Each group can be exported as a separate G-code file via "Export per group".
 */
export interface LayerGroup {
  id: string;
  /** User-visible name — used as the G-code filename base */
  name: string;
  /** Display colour in CSS hex notation, e.g. "#e94560" */
  color: string;
  /** SvgImport.id values belonging to this group */
  importIds: string[];
}

// ─── Jobs ─────────────────────────────────────────────────────────────────────

export interface Job {
  id: string;
  name: string;
  gcode: string;
  machineId: string;
  createdAt: number;
}

// ─── G-code Generation Options ───────────────────────────────────────────────

export interface GcodeOptions {
  /** Application version that generated the output. */
  terraForgeVersion?: string;
  /** Connected FluidNC firmware version, or "Not connected". */
  firmwareVersion?: string;
  arcFitting: boolean;
  arcTolerance: number; // mm tolerance for fitting arcs
  optimisePaths: boolean; // nearest-neighbour reorder to minimise rapid travel
  /** Path direction strategy during optimisation.
   *  "minimize-travel" may reverse individual subpaths to reduce rapids.
   *  "respect" preserves each subpath's original point order. */
  pathDirectionMode?: "respect" | "minimize-travel";
  joinPaths: boolean; // [experimental] connect endpoints within joinTolerance to skip pen up/down
  joinTolerance: number; // mm — max gap between path end and next path start to join (default 0.2)
  liftPenAtEnd: boolean; // send penUpCommand after the last stroke (default true)
  returnToHome: boolean; // send G0 X0 Y0 at end of job (default false)
  /** Optional per-generation override for pen-down delay (milliseconds). */
  penDownDelayMsOverride?: number;
  /** Optional per-generation override for pen-up delay (milliseconds). */
  penUpDelayMsOverride?: number;
  customStartGcode: string; // raw G-code lines inserted after the preamble, before paths
  customEndGcode: string; // raw G-code lines appended after lift/return, before EOF comment
  /** When a page template is active, clip G-code to the page's printable area
   *  (page dimensions minus margin on all sides) instead of the full machine bed. */
  pageClip?: { widthMM: number; heightMM: number; marginMM: number };
  /** Optional per-job drawing speed override (mm/min). Overrides machine drawSpeed when set. */
  drawSpeedOverride?: number;
  /** Optional drag-knife / vinyl cutter compensation settings for this job. */
  vinylCutting?: Omit<VinylCuttingSettings, "enabled">;
  /** Optional weed-border rectangle around the final job bounds. */
  vinylWeedBorder?: Omit<VinylWeedBorderSettings, "enabled">;
  /** Optional travel-triggered pen/brush service moves (prime/wipe or dip/wash). */
  inkService?: InkServiceSettings;
  /** Optional bilinear bed mesh compensation, applied only when supplied. */
  bedMesh?: BedMesh;
}

// ─── Background Tasks ─────────────────────────────────────────────────────────

export type TaskType =
  | "svg-parse"
  | "gcode-generate"
  | "gcode-preview"
  | "file-upload"
  | "file-download"
  | "file-delete"
  | "job-start"
  | "job-control"
  | "ws-connect"
  /** Something failed that nothing was handling: see unexpectedErrors.ts. */
  | "app-error";

export type TaskStatus =
  | "running"
  | "completed"
  | "cancelled"
  | "warning"
  | "error";

export interface BackgroundTask {
  id: string;
  type: TaskType;
  label: string;
  /** 0–100 or null when progress is indeterminate */
  progress: number | null;
  status: TaskStatus;
  error?: string;
}

// ─── FluidNC / Remote File System ─────────────────────────────────────────────

export interface RemoteFile {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
}

export interface MachineStatus {
  /** Raw status string from FluidNC, e.g. "<Idle|...>" */
  raw: string;
  state:
    | "Idle"
    | "Run"
    | "Hold"
    | "Jog"
    | "Alarm"
    | "Door"
    | "Check"
    | "Home"
    | "Sleep"
    | "Unknown";
  mpos: { x: number; y: number; z: number };
  wpos: { x: number; y: number; z: number };
  /**
   * The work offset: the machine position of work X0 Y0 Z0. Absent until
   * the firmware has reported one (as WCO, or WPos alongside MPos).
   */
  wco?: { x: number; y: number; z: number };
  feedRate?: number;
  spindleSpeed?: number;
  /** Current G-code line number being executed (from Ln:) */
  lineNum?: number;
  /** Total G-code lines in the file (from Ln:) */
  lineTotal?: number;
}

/**
 * Whether the machine is part-way through a job: running, held, or stopped
 * at an open door. Listing files then is refused — FluidNC 4.0.x drops every
 * connection when asked to list the SD card mid-job, and the job with it (#170).
 */
export function isJobInProgress(state: MachineStatus["state"] | null | undefined): boolean {
  return state === "Run" || state === "Hold" || state === "Door";
}

/** The error a file listing is refused with while a job is in progress. */
export const LISTING_PAUSED_DURING_JOB = "File listing is paused while a job is running";

// ─── Scheduled job start ──────────────────────────────────────────────────────

/** What to run, and when, for a job set to start later. */
export interface ScheduleJobRequest {
  /** File name, for labels. */
  name: string;
  /** The file on the machine — a local file has already been uploaded. */
  remotePath: string;
  filesystem: "sd" | "fs";
  /** Wall-clock start time, in epoch milliseconds. */
  startAt: number;
  /**
   * The path the canvas preview was loaded from when the job was scheduled
   * (the local path for an uploaded file). Lets the window tell, when the job
   * starts, whether the preview on screen is still this job's.
   */
  previewPath: string;
}

export interface ScheduledJob extends ScheduleJobRequest {
  id: string;
  /**
   * "waiting" until the start time. "overdue" when the start time passed while
   * terraForge could not act on it (the computer was asleep): the job is held
   * until the user says whether to start it late.
   */
  state: "waiting" | "overdue";
}

export interface SchedulerApi {
  /** Rejects when a job is already scheduled or the request is invalid. */
  schedule: (request: ScheduleJobRequest) => Promise<ScheduledJob>;
  cancel: () => Promise<void>;
  get: () => Promise<ScheduledJob | null>;
  /** Answers the prompt for an overdue job: start it now, or drop it. */
  resolveOverdue: (start: boolean) => Promise<void>;
  /** The scheduled job changed: scheduled, overdue, started, skipped or cancelled. */
  onUpdate: (cb: (job: ScheduledJob | null) => void) => () => void;
  /** A scheduled job was sent to the machine. */
  onStarted: (cb: (job: ScheduledJob) => void) => () => void;
}

// ─── IPC / Preload API Contract ───────────────────────────────────────────────

export interface FluidNCApi {
  sendCommand: (cmd: string) => Promise<string>;
  listFiles: (path?: string) => Promise<RemoteFile[]>;
  listSDFiles: (path?: string) => Promise<RemoteFile[]>;
  /**
   * The transfers below (`uploadFile`, `downloadFile`, `uploadGcode`) resolve
   * only once the file has fully arrived. They reject when the transfer
   * fails and also when its task is cancelled, so anything that follows the
   * `await` (running the file, selecting it as the job) is safe to do.
   */
  uploadFile: (
    taskId: string,
    localPath: string,
    remotePath: string,
  ) => Promise<void>;
  downloadFile: (
    taskId: string,
    remotePath: string,
    localPath: string,
    filesystem?: "internal" | "sdcard",
  ) => Promise<void>;
  fetchFileText: (
    remotePath: string,
    filesystem?: "internal" | "sdcard",
  ) => Promise<string>;
  deleteFile: (remotePath: string, source?: "sd" | "fs") => Promise<void>;
  runFile: (remotePath: string, filesystem?: "sd" | "fs") => Promise<void>;
  /** Creates one folder on the SD card; its parent must exist. Wi-Fi only. */
  createSdFolder: (folderPath: string) => Promise<void>;
  /** Deletes a folder on the SD card and everything in it. */
  deleteSdFolder: (folderPath: string) => Promise<void>;
  /**
   * Upload a G-code string directly to the machine SD card.
   * Main process writes a temp file, streams it via the existing upload
   * endpoint, then deletes the temp file.
   */
  uploadGcode: (
    taskId: string,
    content: string,
    remotePath: string,
  ) => Promise<void>;
  /** Pause, resume and abort reject when the control could not be sent. */
  pauseJob: () => Promise<void>;
  resumeJob: () => Promise<void>;
  abortJob: () => Promise<void>;
  connectWebSocket: (
    host: string,
    port: number,
    wsPort?: number,
  ) => Promise<void>;
  disconnectWebSocket: () => Promise<void>;
  onStatusUpdate: (cb: (status: MachineStatus) => void) => () => void;
  onConsoleMessage: (cb: (message: string) => void) => () => void;
  onPing: (cb: () => void) => () => void;
  onFirmwareInfo: (cb: (info: string | null) => void) => () => void;
}

export interface SerialApi {
  listPorts: () => Promise<string[]>;
  connect: (path: string, baudRate?: number) => Promise<void>;
  disconnect: () => Promise<void>;
  onData: (cb: (data: string) => void) => () => void;
  /**
   * The serial port closed on its own (cable unplugged, device reset), with
   * the reason. Not fired for a `disconnect()` the renderer asked for.
   */
  onDisconnected: (cb: (reason: string) => void) => () => void;
}

export interface FsApi {
  openFileDialog: () => Promise<string | null>;
  openImportDialog: (opts?: { allowBitmap?: boolean }) => Promise<string | null>;
  readFile: (filePath: string) => Promise<string>;
  /** Read a file as raw bytes — required for binary formats such as PDF. */
  readFileBinary: (filePath: string) => Promise<Uint8Array>;
  writeFile: (filePath: string, content: string) => Promise<void>;
  saveGcodeDialog: (defaultName: string) => Promise<string | null>;
  saveFileDialog: (defaultName: string) => Promise<string | null>;
  saveLayoutDialog: (defaultName: string) => Promise<string | null>;
  openLayoutDialog: () => Promise<string | null>;
  /** Open a native folder picker. Returns the chosen directory path, or null if cancelled. */
  chooseDirectory: () => Promise<string | null>;
  /** Subscribe to native File-menu → layout action events. Returns an unsubscribe fn. */
  onMenuImport: (cb: () => void) => () => void;
  onMenuOpenLayout: (cb: () => void) => () => void;
  onMenuSaveLayout: (cb: () => void) => () => void;
  onMenuCloseLayout: (cb: () => void) => () => void;
  /** Notify the main process whether the Save/Close Layout menu items should be enabled. */
  setLayoutMenuState: (hasImports: boolean) => void;
  saveConfigs: (configs: MachineConfig[]) => Promise<void>;
}

export interface TasksApi {
  cancel: (taskId: string) => Promise<void>;
  onTaskUpdate: (cb: (task: BackgroundTask) => void) => () => void;
}

export interface ConfigApi {
  getMachineConfigs: () => Promise<MachineConfig[]>;
  saveMachineConfig: (config: MachineConfig) => Promise<void>;
  deleteMachineConfig: (id: string) => Promise<void>;
  getAppConfig: () => Promise<AppConfig>;
  saveAppConfig: (config: AppConfig) => Promise<void>;
  /** Export all configs to a user-chosen .json file. Returns the path written, or null if cancelled. */
  exportConfigs: () => Promise<string | null>;
  /** Import configs from a .json file chosen by the user. Returns counts of added and skipped configs. */
  importConfigs: () => Promise<{ added: number; skipped: number }>;
  /** The user's custom page sizes (page-sizes.json); the built-ins are not included. */
  loadCustomPageSizes: () => Promise<PageSize[]>;
  /** Replace the user's custom page sizes. */
  saveCustomPageSizes: (sizes: PageSize[]) => Promise<void>;
}

/** Why one plugin folder was rejected during discovery. */
export interface RendererPluginDiscoveryError {
  /** The plugin folder's name, as it appears in the plugins directory. */
  folder: string;
  message: string;
}

export interface RendererPluginScan {
  manifests: RendererPluginManifest[];
  errors: RendererPluginDiscoveryError[];
}

/** Outcome of copying the bundled example plugins into the user's folder. */
export interface RendererPluginExampleInstall extends RendererPluginScan {
  /** Folder names copied in. */
  installed: string[];
  /** Folder names already present, left untouched. */
  skipped: string[];
  /** Folder names this build has no way to run yet, so not installed. */
  unsupported: string[];
}

export interface RendererPluginsApi {
  /**
   * Metadata for every currently-discovered plugin, plus the reason each
   * rejected folder was rejected (no plugin code is executed to produce this).
   * Waits for the app's initial scan rather than returning an empty list while
   * it is still running.
   */
  list: () => Promise<RendererPluginScan>;
  /** Re-scan the plugins directory on disk. Returns fresh metadata plus any per-folder discovery errors. */
  rescan: () => Promise<RendererPluginScan>;
  /**
   * Runs a plugin's render() in its isolated host process. Rejects on timeout,
   * crash, or a thrown error. Resolves "source-missing" when `context.source`
   * names an image by id alone and the main process no longer holds it — the
   * caller then sends it again with its pixels.
   */
  render: (pluginId: string, context: PluginRenderContext) => Promise<PluginRenderResult>;
  /**
   * Copies the example plugins that ship with the app into the user's plugins
   * folder, then rescans. Existing folders of the same name are left alone.
   */
  installExamples: () => Promise<RendererPluginExampleInstall>;
  /** Ensures the plugins directory exists and reveals it in the OS file manager. */
  openFolder: () => Promise<void>;
}

export interface AppApi {
  /** Returns the version string from package.json (via app.getVersion()). */
  getVersion: () => Promise<string>;
  /**
   * Tell the main process whether the canvas has changes that are not in a
   * saved layout. While it does, closing the window or quitting asks first.
   */
  setUnsavedChanges: (unsaved: boolean) => void;
  /** Subscribe to the native Help → About menu item. Returns an unsubscribe function. */
  onMenuAbout: (cb: () => void) => () => void;
}

export interface EditApi {
  /** Subscribe to Edit → Copy menu item (fired alongside native webContents.copy). Returns unsub fn. */
  onMenuCopy: (cb: () => void) => () => void;
  /** Subscribe to Edit → Cut menu item. Returns unsub fn. */
  onMenuCut: (cb: () => void) => () => void;
  /** Subscribe to Edit → Paste menu item. Returns unsub fn. */
  onMenuPaste: (cb: () => void) => () => void;
  /** Subscribe to Edit → Select All menu item. Returns unsub fn. */
  onMenuSelectAll: (cb: () => void) => () => void;
  /**
   * Notify the main process whether Copy/Cut should be enabled in the Edit menu.
   * Call with true when an import is selected, false when nothing is selected.
   */
  setHasSelection: (hasSelection: boolean) => void;
}

export interface TerraForgeAPI {
  fluidnc: FluidNCApi;
  serial: SerialApi;
  fs: FsApi;
  tasks: TasksApi;
  config: ConfigApi;
  app: AppApi;
  edit: EditApi;
  rendererPlugins: RendererPluginsApi;
  scheduler: SchedulerApi;
}

// ─── Jog ─────────────────────────────────────────────────────────────────────

export type JogAxis = "X" | "Y" | "Z";
export type JogDirection = 1 | -1;

// Augment Window so the renderer can reference the typed API
declare global {
  interface Window {
    terraForge: TerraForgeAPI;
  }
}
