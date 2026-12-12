# terraForge — Feature Status

## Implemented

### SVG & PDF Import & Canvas

- [x] Import SVG files via native open dialog (filtered to `.svg`)
- [x] **Import PDF files** — "Import PDF" button opens a native dialog filtered to `.pdf`; vector paths are extracted from each page using pdfjs-dist's operator list API; moveTo, lineTo, curveTo (all three PDF variants), closePath, and rectangle operators are all converted to SVG path `d` strings; Y-axis is flipped from PDF bottom-left origin to SVG/screen top-left; coordinates are in PDF points and the import scale is set to `25.4/72` (≈ 0.35 mm/pt) so physical dimensions are preserved automatically; multi-page PDFs produce one `SvgImport` per page (named `<file>_p1`, `<file>_p2`, …); pages with no vector content are skipped; raster-only content is silently ignored

- [x] Import SVG files via native open dialog (filtered to `.svg`)
- [x] Parse all SVG shape types → path `d` strings: `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`
- [x] Rounded-rect support (`rx`/`ry` attributes)
- [x] Physical size detection from SVG `width`/`height` attributes — handles `mm`, `cm`, `in`, `pt`, `pc`, `px`/unitless (96 DPI), so imported SVGs appear at their correct real-world scale by default
- [x] ViewBox offset support — SVGs with non-zero viewBox origins render correctly
- [x] **SVG sub-layer detection** — `<g>` elements that carry an explicit `display` style declaration (e.g. Inkscape sub-layers) are detected at import time and stored as `SvgLayer[]` on the `SvgImport`; initial visibility mirrors the source SVG (`display:none` layers start hidden); each path records the id of its containing layer; the Properties panel groups paths under collapsible layer rows, with per-layer visibility toggle and per-path expand; paths not inside any detected layer group appear in an ungrouped section below; layer visibility is respected by `toVectorObjects()` so hidden layers are excluded from G-code generation
- [x] Grouped import model: one `SvgImport` per file containing `SvgPath[]`, paths preserve relative positions
- [x] Per-import x/y position on bed (mm) — clamped so the object's far edge stays within bed bounds
- [x] Per-import uniform scale
- [x] Per-import width and height inputs (mm) — back-calculate scale from size; clamped to bed boundary from current origin
- [x] **Aspect ratio lock** — padlock icon between W and H fields; locked (default) keeps aspect ratio via shared `scale`; unlocked stores independent `scaleX`/`scaleY` per axis; drag-to-resize handles always restore uniform scale
- [x] **Scale shortcuts** — "Fit to bed" button (maximize icon) scales and repositions import to fill the bed; "1:1 reset" button (minimize icon) restores scale to 1 SVG unit = 1 mm; both sit below the Scale field matching the rotation shortcut style
- [x] Drag to move import on canvas — origin clamped so far edge cannot leave bed boundary
- [x] 8-handle bounding box for scaling (tl, t, tr, r, br, b, bl, l) with correct resize cursors — scale clamped so object cannot grow past bed boundary
- [x] Delete (×) button on selected import
- [x] Delete/Backspace key removes selected import
- [x] Escape key deselects

### Canvas Display

- [x] Bed grid based on machine config dimensions
- [x] 10 mm minor gridlines, 50 mm major gridlines (1 in lines with a major every 6 in when the display unit is inches)
- [x] **Grid toggle** — show/hide grid button beside the page template controls in the toolbar; persisted in the app config store (`showGrid`, default on)
- [x] **Display unit (mm / inches)** — app-wide, set in **Application Configuration → Units** or by right-clicking a ruler (the ruler corner shows the unit); rulers, grid, Properties panel, page margin, renderer fields, G-code options, jog panel and position readout follow it; everything is still stored, and G-code written, in mm, converted only where a length is shown or typed (`LengthInput`, readout formatters); the Machine Configuration dialog stays in mm
- [x] **Gesture cursors held until release** — a rotate, resize or pan keeps its cursor over the whole window until the mouse is released (`useGestureCursor`); the rotate cursor takes the theme's text colour over a halo of the opposite one; resize cursors turn with a single import's rotation (a group resizes against its upright box, so its cursor is unturned)
- [x] **Rotated resize follows the handle** — a single import's scale drag is turned back by its rotation before it is matched against the handle direction, so pulling a handle outward always grows the import
- [x] **New imports placed for the origin** — `initialImportPosition` puts a new SVG or bitmap import in the origin's corner, or centred on the bed for a centre origin
- [x] **Page placement matches the G-code clip** — `pageOffsetMM` places the page outline, paper fill and page-alignment targets where `resolvePageClipRect` clips G-code, for all five origins (centred on the bed for a centre origin)
- [x] Origin marker (red dot at 0,0 in canvas coordinates, coloured red on ruler and bed)
- [x] Bed dimension label
- [x] `vectorEffect="non-scaling-stroke"` — stroke width stays consistent across scales
- [x] `non-scaling-stroke` on G-code toolpath overlay too
- [x] Zoom level percentage badge — bottom-left corner of canvas shows current zoom (e.g. `125%`)
- [x] Space-to-pan mode — hold Space to enter pan mode; cursor changes to grab/grabbing; subtle in-canvas hint shown; release Space to exit
- [x] Middle-mouse-button drag pans the canvas without entering Space mode
- [x] Canvas pan state is preserved across resizes; fit-to-view re-centres on resize only when fitted flag is active

### G-code Generation

- [x] Runs in a Web Worker (renderer never blocks)
- [x] Full SVG path command support: M, L, H, V, C, S, Q, T, A, Z (absolute and relative variants)
- [x] Cubic and quadratic Bézier flattening to polylines
- [x] Elliptical arc flattening
- [x] Applies import position and scale to output coordinates
- [x] G90 absolute mode, G21 mm units
- [x] G0 rapid travel (pen up), G1 linear draw (pen down)
- [x] Per-object progress reporting → task bar progress
- [x] Cancellation support — the cancel button terminates the worker; split-file jobs are cancellable too, and cancelling one file skips the rest of the job (hatch files included)
- [x] **Generation cannot get stuck** — worker `onerror` / `onmessageerror` and a worker that fails to start end the task with an error; `setGenerating(false)` runs in a `finally`; a failed `fs.writeFile` is reported as "Could not save _file_" and a split job carries on
- [x] G-code header with machine name, bed size, origin, optimisation flag, timestamp
- [x] **G-code generation options dialog** — clicking "Generate G-code" opens a tabbed modal with **Paths**, **Options**, **Output**, and (when enabled) **Vinyl** tabs; supports optimisation, join tolerance, output destination selection, page clipping, custom start/end G-code, and split-output modes for per-SVG-layer, per-layer-group, and per-colour-group export; the split-output modes are controlled by a master checkbox with mutually exclusive radio choices, and hatch-only colour exports are nested under colour-group mode; at least one output destination must be selected (Generate button is disabled otherwise)
- [x] **Persisted generation preferences** — dialog settings are stored in `localStorage` under `terraforge.gcodePrefs` and restored on the next session, including join tolerance, delay/speed overrides, split-output mode, hatch export choice, output choices, and vinyl options (weed border enable + margin)
- [x] **(EXPERIMENTAL) Vinyl cutting options** — dedicated **Vinyl** tab in Generate G-code dialog includes: drag-knife compensation toggle, weed border toggle, and per-job weed border margin; the tab is shown only when app-level vinyl features are enabled
- [x] **(EXPERIMENTAL) Vinyl compensation defaults in app config** — Application Configuration exposes drag-knife defaults used by generation: blade offset, corner angle threshold, and blade rotation offset
- [x] **(EXPERIMENTAL) Ink/brush service moves** — travel-triggered pen/brush maintenance: configurable service stations (prime, wipe, dip, wash) with optional motion recipes; two modes: **prime-wipe** (press station for ink priming followed by wipe station) and **brush-dip** (cyclic dip stations with optional wash cadence); stations are visited when accumulated rapid-travel distance exceeds a configurable threshold (with optional jitter); each station can perform a scripted motion (prime-press with configurable depth and repetitions, or brush-motion with back-forth or circular patterns); wash cadence in brush-dip mode applies wash station after every Nth dip; service moves are emitted as G0 plunges interleaved into the G-code output; settings are stored per G-code generation job and reported in the G-code header comment; layer-to-station mapping allows assigning SVG layers to specific dip stations
- [x] **Direct SD upload on generation** — when "Upload to SD card" is selected and the machine is connected, the generated G-code is uploaded to the SD card root; the uploaded file is auto-selected as the queued job so "Start job" is immediately ready; when not connected the option is annotated "(not connected — will be skipped)" but remains selectable for pre-configuring preferences
- [x] `toVectorObjects()` flattens grouped import model for worker compatibility
- [x] **Path optimisation (nearest-neighbour)** — "Optimise paths" checkbox in the generation options dialog; worker collects all subpaths from every visible object into a single pool, reorders them greedily from the current pen position to minimise total rapid travel distance; emitted as a flat optimised sequence (no per-object grouping); optimisation flag reported in G-code header
- [x] **Path direction strategy** — when "Optimise paths" is enabled, a "Path direction" radio group allows users to choose between two modes: (1) "Minimize travel by reversing paths" (default) — optimizer evaluates both the start and end points of each candidate path, reversing it if the endpoint is closer to the next path's start, significantly reducing travel for hatching and parallel-line patterns; (2) "Respect source path direction" — disables path reversal, preserving original directions; useful when backtrack-mode passes are active and forward/reverse pairing must be maintained; both modes reported in G-code header comment
- [x] **Path joining (experimental)** — "Join nearby paths" checkbox with configurable tolerance (default 0.2 mm); applied after NN sort when both options are enabled; merges consecutive subpaths whose endpoint→startpoint distance is within tolerance, eliminating the pen-up/rapid-travel/pen-down cycle between nearly-touching strokes; join flag and tolerance reported in G-code header
- [x] **Plot points (circles)** — optional import-level toggle that emits a single pen tap at the geometric centre of each source circle, intended for stippling workflows where circles represent dots; this is additive to normal circle processing, so stroke outlines and fill/hatch output are still generated when enabled
- [x] **Multiple passes per path** — each `SvgPath` / `VectorObject` carries `passCount` and `passMode` (`repeat`, `backtrack`, `penLift`); the worker expands clipped subpaths according to pass settings before ordering/joining so multi-pass behavior is reflected in generated G-code
- [x] **Optimiser stats** — path processing records subpaths in/out, pen-up travel before and after, and sort/join (and weed border / blade compensation) timings; written into the G-code as comments after the header. Long jobs log each stage's progress (throttled, with rate and ETA), skipped objects and ambiguous layer remaps to the developer console; layer remapping uses a grid lookup and can be cancelled
- [x] **(EXPERIMENTAL) Bed mesh compensation** — when the active machine has a valid mesh and compensation enabled, drawing moves are split at mesh grid boundaries and the bilinearly interpolated Z offset is added to the pen-down height (`JobWriter`); needs pen-up and pen-down commands that both carry a Z word (`supportsBedMeshZCompensation`)
- [x] **Split uploads in a job folder** — "Create folder for split files" under Upload to SD card (on by default; enabled only when output is split and uploaded) uploads split files into `/<job name>/`, creating it and any parents first; FluidNC 4.x creates folders with WebDAV `MKCOL`, 3.x with the `/upload` `createdir` action
- [x] **Smart save filename** — default filename is derived from the import name(s) from the Properties panel; single import uses its name directly; multiple imports appends `+N` (e.g. `logo+1.gcode`); optimised jobs append `_opt` (e.g. `logo_opt.gcode`, `logo+1_opt.gcode`)

### G-code Preview

- [x] Fetch and parse `.gcode`/`.nc` files from the file browser
- [x] Toolpath overlay on canvas — rapids in grey dashed, cuts in the source SVG colours recorded in the G-code's comments, or (palette toggle off) in one colour: blue, or the page's pen colour when a page template is shown
- [x] Bounding box highlight when toolpath selected
- [x] **Toolpath pen width** — cuts drawn at a settable pen width (default 0.5 mm) or as a 1 px hairline, from compact Width / Hairline rows in the toolpath's Properties section; session only, like opacity; rapids stay thin dashes
- [x] **G-code text preview dialog** — the file icon on the toolpath row opens a read-only, wrapping text view of the file with Download and Close buttons and a loading skeleton; local files are read from disk, SD/internal files fetched from the machine
- [x] Delete toolpath with Delete key or × button
- [x] Correct Y-axis flip (machine origin at bottom-left)

### G-code Import

- [x] Fetch and parse `.gcode`/`.nc` files from the host file system and display as per previewing gcode files from SD — "Import G-code" button in the toolbar opens a filtered file dialog (all recognised G-code extensions); file is read from the host filesystem, parsed with `parseGcode`, and displayed as a toolpath overlay on the canvas exactly as SD-sourced previews are
- [x] Allow plotting of imported gcode from memory or temp file (i.e. imported and not on SD card) — "Start job" detects `source: "local"` and automatically uploads the local file to the SD card root before issuing the FluidNC run command; the Job panel labels the file with 🖥 and "(local — will upload)" so the user knows the upload step will occur

### Machine Connection

- [x] Wi-Fi (WebSocket) connection to FluidNC `/ws`
- [x] USB serial connection
- [x] Connect / Disconnect button
- [x] Connection status indicator (green dot + "Connected" label)
- [x] WebSocket ping watchdog — marks connection dead after 15 s of no ping
- [x] Real-time machine status pushed from main process to renderer via IPC
- [x] Real-time position display in status bar (X / Y / Z)
- [x] Machine state display (Idle, Run, Hold, Alarm, etc.)
- [x] Show connected firmware version near online status (detected via [ESP800] probe; displayed as e.g. "FluidNC v4.0.1" to the left of the connection dot)

### Machine Configuration

- [x] Multiple machine config profiles (add, edit, delete)
- [x] Machine selector dropdown in toolbar
- [x] Config fields: name, bed width/height, origin, pen type, pen up/down commands, feedrate, connection (Wi-Fi host/port or serial path)
- [x] Configs persisted to disk via IPC
- [x] Duplicate existing config — "Copy" button in sidebar creates a deep clone of the selected config with name prefixed "Copy of …", assigns a new UUID, persists it, and selects it for editing
- [x] Reorder configs in config list — drag-and-drop via `@dnd-kit/sortable`; each sidebar row has a grab handle on the left; new order is persisted atomically via `fs.saveConfigs`
- [x] Should not be able to change machine config while connected — active config form is read-only (fieldset disabled + amber banner) when connected; machine selector dropdown in toolbar is disabled; "Set as Active" and "Del" buttons are blocked; non-active configs remain editable
- [x] Changing pen type should change commands — selecting a pen type auto-populates defaults (solenoid: `M3S0`/`M3S1`; servo & stepper: `G0Z15`/`G0Z0`); prompts before overwriting custom values; ⇕ Swap button reverses up/down (handles reversed solenoid wiring); ↺ Reset button restores type defaults; commands remain free-text editable; contextual hint shown per type
- [x] Five origin modes — bottom-left, top-left, bottom-right, top-right, **center**; all five are supported in the canvas coordinate system, G-code toolpath overlay, ruler, and origin marker; center origin places (0,0) at the centre of the bed with ± coordinates on both axes
- [x] WebSocket port override (`wsPort`) — optional per-config field in the Machine Config dialog; auto-detects from `[ESP800]` firmware version query at connect time; FluidNC 4.x shares the HTTP port (leave blank); older ESP3D-based firmware uses port 81; explicit value overrides auto-detect
- [x] Export / Import machine configs — "↑ Export" saves all configs to a user-chosen `.json` file; "↓ Import" reads a JSON file and merges configs, skipping duplicates by ID or name; import result reports added/skipped counts
- [x] **Config files written safely** — `machine-configs.json`, `app-config.json` and `page-sizes.json` are written to a temporary file and renamed into place, one write at a time; a file that cannot be parsed is set aside as `<name>.<timestamp>.bak` rather than overwritten with defaults
- [x] **Ink service stations per machine** — `MachineConfig.inkServiceStations` (defaults apply when absent); edited under Machine Configurations → Paint/Ink Stations, saveable while connected; the pre-existing app-wide list is copied into each machine config on first run
- [x] Settings dialog tabbed sections — reusable tab header with **Machine Configurations** and **Application Configuration** sections
- [x] **Active machine remembered** — `activeConfigId` is kept in local storage and restored at launch while that machine still exists, falling back to the first config otherwise; **Set as Active** is disabled (with a tooltip) when the selected machine is already active
- [x] **Puck height** — optional "Puck height (mm)" for servo and stepper pens, kept only when positive; enables Zero Z on a puck in the jog panel
- [x] **Page position** — "Page Position" in a machine profile: Page X / Page Y (mm along the machine axes from X0 Y0 to the page's near corner, or its centre for a centre origin), **Use pen position** to take them from the pen's work position, and a note on whether the page shown fits on the bed; moves the canvas page, paper fill, template alignment, G-code page clip and new-import placement, so X0 Y0 can stay at home where a bed mesh was calibrated; editable while connected
- [x] **(EXPERIMENTAL) Bed mesh origin check** — a mesh calibrated from the homed position records the work offset (WCO) of X0 Y0; starting, scheduling or running a job with compensation on asks first if X0 Y0 has moved more than 1 mm from there
- [x] **(EXPERIMENTAL) Bed mesh calibration wizard** — **Bed Mesh Compensation → Configure Mesh** in a machine profile; four steps (grid: name and 2–32 × 2–32 points; origin: home automatically or manually, with a check on where X0 Y0 sits after homing; probe: lower the pen to the bed and record each point, offsets relative to the first; review: heat map and offset table, Save / Save and enable / Discard); Stop (feed hold, then reset) while moving; needs this machine connected and Z-based pen commands; the mesh is stored in the machine profile with an **Enable bed mesh compensation** toggle
- [x] **Application Configuration sections** — Units, G-code Pass Settings, Logging, Console, Canvas, Vinyl Cutting Mode, Bitmap Import, Paint/Ink Brush Mode, Renderer Plugins
- [x] App-level pass override toggle — **Application Configuration → G-code Pass Settings** includes "Enable per-path pass overrides in the Properties panel"; persisted in `terraforge-app-config`; default is off (layer/colour pass controls only)

### File Browser

- [x] Internal FluidNC filesystem browser (`/files` endpoint)
- [x] SD card filesystem browser (`/sd` endpoint)
- [x] Directory navigation (click folders to enter, `/ ` to go up)
- [x] File listing with size display
- [x] Upload any file type (unrestricted native dialog)
- [x] Download file (save to local disk) — G-code files use a `.gcode`/`.nc`/`.cnc`-filtered save dialog; all other file types use an unfiltered save dialog
- [x] Delete file
- [x] **Create and delete folders on the SD card** — New folder button in the SD pane's path bar and a delete button on folder rows; names are checked before the machine is asked; each change is confirmed by listing the parent again; FluidNC 4.x uses WebDAV (`MKCOL` / `DELETE` on `/sd/...`), 3.x the `/upload` actions; over serial, delete uses `$SD/Delete` and create is unavailable
- [x] **No listing during a job** — panes hold back listings while the machine is running, held or at an open door, keep the last listing with "Paused during job" in the header, and list again when the job ends; the FluidNC client also refuses listings in those states; the File Browser is hidden rather than unmounted when collapsed
- [x] Run file on machine immediately via ▶ button per file row
- [x] Click file row to select it as the queued job file (highlighted in blue); clicking again deselects
- [x] G-code preview button on `.gcode`/`.nc` files — loads toolpath overlay on canvas
- [x] Upload/download progress tracked in task bar
- [x] **Transfers cannot hang** — an upload settles on a request, form, read-stream or response error and on a connection that closes before the machine replies; uploads and downloads are given up after 60 s with no data moving ("Upload stalled" / "Download stalled")
- [x] **No partial downloads** — a download is piped (`stream/promises.pipeline`) to `<name>.part` and renamed into place when complete; on failure or cancel the partial is deleted and an existing destination file is left untouched
- [x] Auto-refresh listing after upload
- [ ] Internal file browser condensed by default
- [ ] Don't try to fetch file contents until we have a sucessful connection to avoid unfriendly errors

### Job Control

- [x] Start job button — disabled until a valid G-code file is selected in the file browser
- [x] Selected job file shown in Job panel with name; warns if selected file is not a recognised G-code extension
- [x] Supported G-code extensions: `.gcode`, `.nc`, `.g`, `.gc`, `.gco`, `.ngc`, `.ncc`, `.cnc`, `.tap`
- [x] Pause job
- [x] Resume job
- [x] Abort job
- [x] Job progress bar (line number / total lines, from FluidNC status)
- [x] Indeterminate progress animation when line total unavailable
- [x] Running / Paused state labels
- [x] **Scheduled start** — clock button beside Start job opens a dialog to start the selected file at a time of day or after a delay; a local file is uploaded straight away; while waiting, the Start button gives way to the job's name, start time, a live countdown and a cancel button. The timer lives in the main process (`jobScheduler.ts`), armed for at most 15 s at a time and re-read against the wall clock, and on wake; idle sleep is blocked while a job waits. At the start time the machine must be connected and Idle — over Wi-Fi it is asked for status (`?` over the WebSocket) first — otherwise the start is skipped with an error notification. A start missed by more than a minute is held and the user asked whether to start it now. One job at a time; not persisted across restarts

### Jog Controls

- [x] X+, X-, Y+, Y- jog buttons
- [x] Z+, Z- jog buttons (pen up/down for servo/stepper use `$J=G91 G21 Z±N F<rate>` — same jog protocol as X/Y; solenoid pen type sends configured pen command)
- [x] Step size selector: 0.1 / 1 / 10 / 100 mm (0.01 / 0.1 / 1 / 10 in when the display unit is inches)
- [x] Configurable feedrate input
- [x] Go-to-origin button (G0 X0 Y0)
- [x] **Run Homing button in Jog panel** — sends `$H` to trigger the FluidNC homing cycle
- [x] **Set Zero button in Jog panel** — sends `G10 L20 P1 X0 Y0` to make the current position X0 Y0 (Z unaffected)
- [x] **Zero Z** — sets the current Z as Z0 (`G10 L20 P1 Z0`); disabled for solenoid pens. Once the machine has a puck height it becomes a split button: the main part zeroes in the selected mode and shows the Z it will set ("0" on paper, the puck height on a puck); the menu switches between **Zero on paper (Z0)** and **Zero on puck**. On a puck it sends `G10 L20 P1 Z<height>`, negated when the pen-up command moves −Z (the jog invert setting is only the fallback when the pen commands have no comparable Z). The mode is remembered per machine in local storage, not in the machine config
- [x] Jog panel shown/hidden via toolbar toggle
- [x] Homing cycle button (`$H`) in main toolbar — disabled when not connected
- [x] Floating draggable jog panel — jog panel opens as a fixed-position overlay; drag handle at the top allows repositioning anywhere on screen; last position preserved within the session
- [ ] Pen specific job controls (up/down if solenoid, slider + buttons if servo or stepper)

### Console

- [x] Real-time console output from FluidNC (WebSocket stream)
- [x] Scrollable, monospaced log panel
- [x] Clear button
- [x] Copy button (whole buffer to the clipboard) and Export button (saves it as a `.txt` file)
- [x] Follows new output only while scrolled to the bottom; scrolled up it stays put, with a "Jump to latest" button to resume
- [x] Selectable text — click the log, then Ctrl+A / Ctrl+C select and copy its text rather than acting on the canvas
- [x] Console history size — **Application Configuration → Console** sets how many lines are kept (100–10,000, default 500)
- [x] Command input (send raw G-code commands)
- [x] Console timestamp display toggle — **Application Configuration → Console** includes "Show date and time on console lines"; when enabled, each console entry is prefixed with a local `YYYY-MM-DD HH:mm:ss` timestamp
- [x] Alarm state badge becomes a clickable button — sends `$X` to clear the alarm
- [x] Emergency-stop button — persistent button in the console header; sends realtime Feed Hold (`!`) to halt motion without a confirmation dialog
- [x] Firmware restart button — "⚠ Restart FW" button visible in console header when connected; sends `[ESP444]RESTART` to reboot the ESP32; automatically disconnects the app and shows a reconnect prompt; confirms with the user before firing

### Background Task UX

- [x] Toast stack overlay — tasks appear as a floating stack in the top-right corner of the main canvas panel (not in the document flow; nothing is pushed or reflowed)
- [x] Fixed 280 px width on all toasts — consistent size regardless of label length
- [x] Determinate progress bar when progress % is known
- [x] Indeterminate spinner when progress is unknown
- [x] Per-task label
- [x] Tooltip on task label shows full text when truncated by overflow
- [x] Status icons: ✓ green for completed, ✕ red for cancelled, ! red for errors
- [x] Completed and cancelled toasts auto-dismiss after 8 s; errors never auto-dismiss (must be manually dismissed)
- [x] Error toasts surface the error message as a second line below the label
- [x] Cancel button on each running task — calls renderer-side cancel callback directly (no IPC round-trip) for tasks whose work runs in the renderer
- [x] G-code generation cancellation: cancel button posts a `cancel` message directly to the Web Worker via a callback registered in `taskStore`; worker emits a distinct `cancelled` message type (not re-used as `error`)
- [x] Cancel callbacks stored in a plain module-level `Map` outside of immer state to avoid immer's freeze/proxy cycle breaking function values
- [x] IPC fallback for main-process tasks (file upload/download) that have no renderer-side callback
- [x] Task types: `svg-parse`, `gcode-generate`, `gcode-preview`, `file-upload`, `file-download`, `file-delete`, `job-start`, `job-control`, `ws-connect`, `app-error`
- [x] **Connection task waits for the machine** — a Wi-Fi connection reads "Waiting for _host_ to respond…" until the first WebSocket frame (`wsLive`) and only then "Connected"; cancellable until then; "No response from _host_" after 20 s (`machineConnection.ts`)

### Error Containment

- [x] **Panel error boundaries** — the toolbar, file browser, job controls, canvas, notifications, console, properties panel and jog controls each sit in a `PanelBoundary`; a render error replaces that panel with a message and a **Retry** button in the same space, and is written to the console panel
- [x] **Crash screen** — a top-level boundary in `App` shows `AppCrashScreen` instead of a blank window: **Try again** (stores keep the layout), **Reload window**, and **Pause job** / **Abort job** while a machine is connected
- [x] **Unhandled errors are reported** — renderer `unhandledrejection` / `error` (`utils/unexpectedErrors.ts`) and main-process `unhandledRejection` / `uncaughtException` (`main/bootstrap/unexpectedErrors.ts`) write a `[terraForge] Unexpected error: …` console line and raise one replaceable error toast; main falls back to an error box when no window can show it

### Security Hardening

- [x] **Sandboxed main window** — `sandbox: true` alongside `contextIsolation` and no Node integration; the preload uses only `contextBridge` and `ipcRenderer` (`main/bootstrap/window.ts`)
- [x] **No navigation away from the app** — `will-navigate` is cancelled for anything but a reload of the app's own page, so a link or a file dropped on the window cannot replace the app; `window.open` is always denied
- [x] **External links limited to `https:` and `mailto:`** — a link the window opens goes through `main/security/externalLinks.ts`; any other scheme (`file:`, `http:`, custom protocol handlers) is refused. The renderer has no IPC for opening a URL
- [x] **File access limited to what the user picked** — `fs:readFile`, `fs:readFileBinary`, `fs:writeFile`, `fluidnc:uploadFile` and `fluidnc:downloadFile` reject any local path that did not come from a native file dialog in the current run (`main/security/pathGrants.ts`): open dialogs grant read, save dialogs grant write and read-back, the split-export folder grants writing files directly inside it

### Properties Panel

- [x] Import name editing — double-click the import name in the Properties panel to rename it inline; confirms on Enter or blur; cancels on Escape; name feeds the G-code save dialog default filename
- [x] Per-import visibility toggle — eye icon on each import row toggles visibility on canvas and excludes it from G-code generation
- [x] Expandable path list — each import row has a ▸/▾ toggle to show/hide the individual paths it contains, with layer/group names or short IDs
- [x] Per-path visibility toggle — each path within an import can be shown/hidden independently; hidden paths are excluded from G-code output
- [x] Remove individual paths — ✕ button per path deletes it from the import without removing the whole import
- [x] By Layer / By Colour switcher — expanded import view can group rows by source layer or by detected source colour
- [x] Layer/colour pass flyout controls — repeat icon on layer and colour rows opens a flyout with pass count (1-99) and mode (`repeat`, `backtrack`, `penLift`)
- [x] Optional per-path pass flyout controls — repeat icon on path rows appears only when app-level per-path pass overrides are enabled
- [x] Pass precedence is last-write-wins — group pass edits write values onto all paths in the group; later path edits can diverge; later group edits overwrite those path values again
- [x] **Rotation controls** — numeric angle input in Properties panel; CCW / CW shortcut buttons; ±5° / ±15° / ±45° preset buttons; configurable step-size flyout; rotation snaps to the nearest 0° / 45° / 90° / 135° / 180° / 225° / 270° / 315° preset when within 3° of one
- [x] **Position (X/Y) inputs** — explicit mm coordinate inputs in Properties panel, clamped to bed bounds; synced with canvas drag
- [x] **Template-aware alignment controls** — alignment buttons can target either the full machine bed (default) or, when a page template is active, the page boundary / margin boundary; the Properties panel includes an "Align to template" checkbox plus Page/Margin radio selector
- [x] **Stroke width per import** — configurable pen stroke width, 0.01–100 mm, on a log-scale slider (0.03–20 mm) with a typed field for the full range; 0 is not accepted; when the import belongs to a layer group the new stroke width is synced across all imports in that group automatically (ungrouped imports share one value); bitmap imports show the control too
- [x] **Hairline preview** — switch under Stroke width draws outlines and hatching as a 1 px line of constant on-screen width; shared like stroke width; preview only
- [x] **Centre marker toggle** — checkbox shows/hides a crosshair (+) at the geometric centre of the selected import or toolpath; rendered at screen-constant size so it stays visible at any zoom
- [x] **Hatch fill controls** — per-import enable/disable checkbox; configurable spacing (mm) and angle (degrees); hatch lines are auto-regenerated when the import is scaled so physical spacing is preserved; hatch paths are included in G-code output as ordinary strokes
- [x] **G-code toolpath properties** — when a toolpath is selected the Properties panel shows: filename, file size (B / KB / MB), total line count, feedrate extracted from the first `F` word, and estimated job duration (see Estimated job time below), plus Opacity, Width and Hairline preview controls

### Layer Groups

- [x] Named, colour-coded layer groups for multi-pen / multi-colour workflows — add, rename, and delete groups; assign a colour used as the canvas stroke tint for all member imports
- [x] Drag imports into / out of groups in the Properties panel sidebar
- [x] Collapse / expand groups in the Properties panel
- [x] Group move / scale / rotate — selecting a group transforms all member imports together around the group centroid
- [x] G-code generation per group — `toVectorObjectsForGroup()` and `toVectorObjectsUngrouped()` allow generating separate G-code files for each pen layer
- [x] Stroke width synced across group — changing stroke width on any member propagates to all imports in the same group

### Copy / Paste

- [x] Copy (Ctrl+C) / Cut (Ctrl+X) / Paste (Ctrl+V) for imports — in-memory clipboard; paste produces a positionally-offset clone with an auto-numbered name (e.g. `logo copy`, `logo copy (2)`)
- [x] Native Electron Edit menu wires up Undo (Ctrl+Z), Redo (Ctrl+Shift+Z), Cut, Copy, Paste, Select All with standard accelerators

### Undo / Redo

- [x] 50-step undo/redo history in `canvasStore`; canvas gestures (drag, rotate, scale) call `snapshotForGesture()` at mousedown and `commitGesture()` on mouseup — trivial interactions that produce no change are discarded so the stack is never polluted; redo stack is cleared on any new edit
- [x] Every change to the layout is undoable — imports, pastes, deletes, property edits (import and path), layer groups, page template — through `history.edit()`; changes made in one turn of the event loop are one step, and continuous edits of one property (typing, sliders) within 1 s coalesce into one step; render results applied in the background (`applyRenderResult`) are not steps

### Layout Management

- [x] **Save layout** — saves all imports, layer groups, toolpath reference, and canvas settings to a user-chosen `.json` file via a native save dialog
- [x] **Open layout** — restores a previously saved layout including imports, groups, and toolpath references via a native open dialog
- [x] **Close layout** — `CloseLayoutDialog` confirmation prompt before discarding unsaved changes; accessible from the File menu
- [x] **Unsaved-changes prompt** — the renderer reports `hasUnsavedChanges` to main (`app:setUnsavedChanges`); closing the window or quitting then asks "Close without saving / Cancel" (`src/main/bootstrap/unsavedChanges.ts`)
- [x] **Layout validation** — `parseLayout` checks a `.tforge` file's structure before anything is loaded and refuses one saved by a newer layout format (`tfVersion` > `LAYOUT_VERSION`)

### Page Templates

- [x] **Page menu** — a folding tree: Favourites (star any size; says how when empty), Custom, then Standard holding the built-in sections; open sections and favourites are remembered, it opens on the current page's section, and it works from the keyboard (arrows, Enter, `*` to star, type to jump)
- [x] Built-in page sizes, in the page menu's Standard section: ISO A (A0–A7), ISO SRA (SRA0–SRA4), ISO B (B3–B6), US (Letter, Legal, Tabloid, Half Letter, Executive, ANSI C), photo & card (3×5–8×10 in), art paper (9×12–18×24 in), postcards (A6, 3.5×5–6×11 in), envelopes (DL, C4–C6, #10)
- [x] Page template overlay on canvas — shows the selected paper boundary as a visual reference for print-size artwork; overlay is non-interactive and renders below imports
- [x] **Visible page margin** — the band between the page edge and the margin is tinted, and the page and margin outlines are drawn more strongly, so it is clear where G-code will be clipped
- [x] **In-app custom page sizes** — the toolbar's pencil opens a Custom Page Sizes dialog that lists the user's own sizes and creates, edits and deletes them (typed in mm or inches, with a prompt before unsaved changes are discarded); they are stored in `page-sizes.json` (custom sizes only) and listed under "Custom"
- [x] **Paper and pen colours** — a page template has a paper colour (default white; presets for cream, kraft, grey, black) filled beneath imports on the canvas, and a pen colour (default black) used to preview SVG paths, single-colour bitmaps and an uncoloured G-code toolpath; selection shown by shading the pen colour; colour separation unmixes inks against the paper colour
- [x] **Pen-width preview** — SVG and bitmap strokes drawn at the pen's real width (the import's stroke width), so zoomed-out previews show true plot density

### Bitmap Import (EXPERIMENTAL)

- [x] **Bitmap import** — PNG, JPEG and WebP images, enabled in Application Configuration; images above 10 px/mm at their placed size are stored smaller at the same physical size
- [x] **Renderers** — built in: spiral amplitude, circular tone rings, row & diagonal lines, concentric boxes, concentric polygons, radial burst, isometric grid, dot halftone; line renderers share waveform, light tooth, tone → frequency, amplitude, angle, origin, clip-to-image and peak-clip settings
- [x] **Tone controls** — auto levels, contrast and smoothing applied to the image before any renderer, including plugins
- [x] **Background rendering** — renders run off the UI thread, superseded renders are cancelled, and a status label shows Pending / Rendering / Ready / Failed; a drawing made by an older renderer version offers **Re-render** instead of changing silently
- [x] **Rasterised previews** — dense drawings are previewed from images drawn off-thread, keeping pan, zoom and drag smooth
- [x] **Colour separation** — RGB (light inks on dark paper), RGB (white paper), CMY, CMYK and custom palettes; custom palettes and RGB on white are solved by constrained least-squares ink unmixing against the paper colour (inks multiply on light paper, add light on dark paper); each ink's pattern can be offset from the others' like print screen angles
- [x] **Multi-pen plotting** — each separated ink is a colour group: "Export one file per colour group" writes one G-code file per ink, and inks can be hidden to leave them out; halftone dots can be plotted as single pen taps (Plot points)
- [x] **Renderer plugins** — sandboxed third-party renderers installed from a plugins folder, with example plugins and an [authoring guide](renderer-plugin-authoring.md)

### Architecture

- [x] Electron + React 19 + TypeScript throughout
- [x] Node integration disabled in renderer — all IPC via `contextBridge`
- [x] Fully typed `window.terraForge` API (`fluidnc`, `serial`, `fs`, `tasks`, `jobs`, `config`)
- [x] Zustand stores: `canvasStore`, `machineStore`, `taskStore`, `consoleStore`
- [x] SVG → G-code engine in Web Worker (`svgWorker.ts`)
- [x] TailwindCSS styling, Vite 7 + electron-vite 5 build

---

## Not Yet Implemented

- [ ] **Pen pressure** Encode pen height into source drawing (3d model with z height). how do we do this?

### Canvas

- [x] **Rotation** — rotation handle (filled circle above the top-centre edge of the selection box) supports drag-to-rotate; bounding box and all 8 scale handles track the rotated position; rotation numeric input in the Properties panel; rotation is applied in G-code output via `transformPt` in `gcodeEngine.ts`
- [x] **Canvas zoom / pan** — scroll-to-zoom (mouse wheel), Space+drag pan, middle-mouse-button drag pan, +/− overlay buttons, keyboard shortcuts (Ctrl+Shift++/−)
- [ ] **Snap to grid** — no grid snapping when dragging (rotation snap to 45° increments IS implemented; see Rotation controls in Properties Panel above)
- [x] **Undo / redo** — 50-step history stack in `canvasStore`; see Undo / Redo section above
- [x] **Canvas ruler / dimension overlay** — screen-space X/Y rulers with adaptive tick density, mm labels, and origin highlighted in red
- [x] **Multi-select** — Ctrl+A selects all imports simultaneously; repeated Ctrl+A cycles: all → first single → all; grouped move / scale / rotate applies to all selected objects around the group centroid; individual Ctrl+click multi-select and rubber-band marquee selection are not yet implemented
- [x] **Live plot progress on canvas** - completed segments coloured red (cuts) and orange (rapids) overlay the toolpath exactly; progress is tracked by projecting the machine's reported WPos onto the nearest G-code segment rather than tracing raw coordinates, so the overlay stays on the path even with sparse position samples; partial segment progress is shown mid-segment; accumulates incrementally; resets on new job start or toolpath change
- [x] **Pen position crosshair** — Lucide Crosshair icon tracks the current work position in real-time whenever the machine is connected; WCO-corrected (prefers WPos: from FluidNC status, falls back to MPos − tracked WCO offset so Set Zero use-cases work correctly); rendered as a constant-size screen-space overlay with a subtle glow so it stays visible at any zoom level over complex drawings; shows the commanded pen state — green when raised, red with a filled centre dot when lowered, grey when the pen commands can't be told apart from the status report (Z position for Z-driven pens, FS: spindle value for M3/M4 S solenoids)

### SVG Import

- [x] **SVG `transform` attribute resolution** — `transform` attributes on `<path>`, `<g>`, and all ancestor elements are resolved and baked into the path `d` coordinates at import time; handles `translate`, `scale`, `rotate`, `matrix`, and arbitrary compositions including Inkscape layer matrices
- [ ] **Import multiple SVGs at once** — dialog is single-select
- [ ] **Layer / group visibility control before import** — no pre-import layer preview
- [ ] **DXF import** — only SVG and PDF are supported
- [ ] **Paste SVG from clipboard**

### G-code Generation

- [ ] **Arc fitting (G2/G3)** — not yet implemented (`arcFitting` option exists in `GcodeOptions` and is forwarded to the worker; worker always uses linear segments)
- [x] **origin mode** — `origin: "top-left"` G-code should observe origin setting
- [ ] **Per-import feedrate override**
- [ ] **Toolpath simulation** — animate pen movement before sending, estimate job duration
- [ ] **Reverse and trace same path** - draw a path twice but in different directions - complicates nearest neighbour?
- [ ] **Paint pot dip and pen (posca) priming** - To do painting with a regular brush, need to dip it into a paint pot (multiple pots). This overlaps with priming a paint pen - pressing instead of dipping.

### Machine Control

- [x] **Auto-reconnect on WebSocket drop** — exponential back-off starting at 3 s, doubling each attempt up to 60 s; each reconnect attempt gets a unique generation counter to invalidate stale event handlers; HTTP 503 responses accelerate the back-off; WebSocket port re-detected from `[ESP800]` on each attempt; intentional disconnect sends close code 1000 to avoid wedging the ESP32's WebSocket slot
- [ ] **Serial streaming** — streaming G-code line-by-line over USB serial is not implemented; current serial API only sends individual commands
- [ ] **Bluetooth connection** — FluidNC supports Bluetooth; `MachineConfig.connection` type could be extended to `"wifi" | "usb" | "bluetooth"`
- [x] **Homing sequence button** (`$H`) — in main toolbar, disabled when not connected
- [ ] **Probe / touch-off** — no probe input support; manual alternatives are Zero Z on a puck and the bed mesh wizard's manual probing
- [x] **Alarm clear** (`$X`) — clicking the pulsing ALARM badge in the console header sends `$X`

### Job Control

- [ ] **Direct streaming to machine** — current flow requires upload to SD first; streaming G-code directly from the app without an SD card is not supported
- [ ] **Job queue** — only one job at a time, no queue management
- [ ] **Saved job history**

### File Browser

- [x] **Download save dialog** — G-code files use a filtered dialog; non-G-code files use an unfiltered dialog
- [ ] **Rename file on machine**
- [x] **Create directory** — see File Browser above

### UX / Polish

- [ ] **Keyboard shortcut map** — no dedicated help panel, but the following shortcuts ARE implemented: Space+drag=pan, middle-mouse=pan, Ctrl+0=fit-to-view, Ctrl+Shift++/−=zoom, Delete/Backspace=remove selection, Escape=deselect, Ctrl+Z=undo, Ctrl+Shift+Z=redo, Ctrl+A=select all, Ctrl+C=copy, Ctrl+X=cut, Ctrl+V=paste, Ctrl+I=import SVG, Ctrl+O=open layout, Ctrl+S=save layout
- [ ] **First-run onboarding wizard** — no guidance for new users to set up a machine config
- [ ] **Recent files list**
- [x] **Notifications for completed/cancelled/failed tasks** — toast stack with auto-dismiss for completed/cancelled (8 s) and persistent display for errors
- [x] **Error detail in task toasts** — errored tasks show the error string as a second line below the label
- [x] **Modal keyboard and focus handling** — `useModalFocus` moves focus into each dialog on open (a `data-autofocus` target, else the first tabbable element), traps Tab, stops keys reaching window shortcuts, and returns focus to the opener on close; Enter confirms and Escape cancels, and Enter on a focused button leaves activation to that button
- [x] **Dark / light theme toggle** — Moon / Sun icon button in the toolbar; `useThemeStore` with `toggleTheme()` / `setTheme()`; applies `dark` / `light` class to `<html>` element immediately; persisted across sessions in `localStorage` under `terraforge-theme`
- [x] **Zoom-to-fit** button (⊡) in canvas overlay centres and scales the bed to fill the viewport; Ctrl+0 keyboard shortcut; button highlights red when actively fitted; re-fits automatically on window resize
- [ ] **Print / export canvas as image**

### Distribution / Build

- [ ] **Code signing (Authenticode)** — currently unsigned; causes AV false positives on the NSIS installer (SpiderBanner.dll flagged 1/72 on VirusTotal). Fix: obtain an Authenticode cert and sign the installer + app binary in CI
- [ ] **Portable / zip target** — switching `win.target` from `nsis` to `["portable","zip"]` eliminates the NSIS plugin bundle entirely and avoids the SpiderBanner false positive; portable EXE is arguably better UX for a developer tool

### Nice-to-Have (Not in Spec)

- [ ] **Path reorder in properties panel** (drag-to-reorder paths within an import)
- [ ] **Air/vacuum pen control** (non-solenoid accessories)
- [ ] **Jog with keyboard arrow keys**
- [ ] **Gamepad / joystick input for jog**
- [ ] **Machine status history chart** (position over time)
- [ ] **FluidNC config file editor** (edit `config.yaml` in-app)
- [x] **Estimated job time** — shown in the Properties panel when a G-code toolpath is selected; computed as `(totalCutDistance / feedrate) + (totalRapidDistance / rapidRate)` where `rapidRate = min(feedrate × 5, 10 000 mm/min)`; formatted as `15 s`, `3 m 45 s`, or `1 h 22 m`; feedrate extracted from the first `F` word in the file; distances accumulated during `parseGcode`
- [ ] **Crash / alarm detection with auto-pause**
- [ ] **Tool/pen preset library**
- [ ] **SVG optimisation before import** (remove duplicate nodes, merge short segments)
- [ ] **Multi-file G-code** (concatenate multiple imports into a single job file)
