# terraForge — User Guide

> **Version:** 1.6
> This guide covers all currently implemented features of terraForge.

---

## Table of Contents

1. [What is terraForge?](#1-what-is-terraforge)
2. [Application Layout](#2-application-layout)
3. [First-Time Setup — Machine Configuration](#3-first-time-setup--machine-configuration)
4. [Connecting to Your Machine](#4-connecting-to-your-machine)
5. [Importing Files](#5-importing-files)
6. [Working on the Canvas](#6-working-on-the-canvas)
7. [The Properties Panel](#7-the-properties-panel)
8. [Layer Groups](#8-layer-groups)
9. [Bitmap Images (Experimental)](#9-bitmap-images-experimental)
10. [Generating G-code](#10-generating-g-code)
11. [The File Browser](#11-the-file-browser)
12. [Running a Job](#12-running-a-job)
13. [Jog Controls](#13-jog-controls)
14. [Console & Alarm Handling](#14-console--alarm-handling)
15. [Background Tasks](#15-background-tasks)
16. [Layout Management & Page Templates](#16-layout-management--page-templates)
17. [Keyboard Shortcuts](#17-keyboard-shortcuts)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. What is terraForge?

terraForge is a desktop application for controlling FluidNC-based pen plotters — especially the **TerraPen**. It lets you:

- Import **SVG** and **PDF** artwork and position it on the machine bed
- Convert SVG/PDF paths to G-code, with optional path optimisation to minimise pen travel
- Preview G-code toolpaths on the canvas before plotting
- Import G-code files from your computer and run them directly
- Upload files to and manage your machine's SD card (internal flash and SD card)
- Start, pause, resume, and abort jobs
- Jog the machine and send raw commands via the console
- Organise imports into **layer groups** for multi-pen plotting
- Export separate G-code files by **SVG layer**, **layer group**, or detected **source colour**
- Override draw speed and pen timing per generated job when needed
- **Undo/redo** and **copy/paste** canvas objects
- **Save and reopen layouts** (.tforge files)
- **Page template overlays** for print-size artwork
- Toggle between **dark and light themes**

terraForge communicates with FluidNC over **Wi-Fi (WebSocket + HTTP REST)** or **USB serial**. The WebSocket connection auto-reconnects with exponential back-off if the link drops.

---

## 2. Application Layout

![Full application window showing all panels](../docs/resources/01-full-app.png)

### Panel Summary

| Area                   | Location         | Purpose                                              |
| ---------------------- | ---------------- | ---------------------------------------------------- |
| **Toolbar**            | Top              | Connect, import, generate, home, jog, settings       |
| **File Browser**       | Left (240 px)    | Browse FluidNC internal filesystem and SD card       |
| **Canvas**             | Centre           | Visualise the bed, SVG imports, and G-code toolpaths |
| **Properties**         | Right (256 px)   | Position, scale, and manage imported objects         |
| **Console**            | Bottom-left      | Real-time FluidNC output; send raw commands          |
| **Job**                | Bottom-right     | Start/pause/resume/abort; job progress bar           |
| **Notification stack** | Canvas top-right | Background task progress and notifications           |

---

## 3. First-Time Setup — Machine Configuration

Before you can connect, you need to create at least one **machine configuration profile**.

### Opening the Settings Dialog

Click the **⚙** (gear) button at the far right of the toolbar.

![Settings button highlighted in toolbar](../docs/resources/02-settings-btn.png)

The Settings dialog has two tabs:

- **Machine Configurations** — create and manage machine profiles.
- **Application Configuration** — app-wide behavior settings.

### Creating Your First Profile

![Machine Configurations dialog](../docs/resources/03-machine-config-empty.png)

1. Click **+ New** in the sidebar.
2. Fill in the **General** section:

   | Field               | Description                       | Example       |
   | ------------------- | --------------------------------- | ------------- |
   | **Name**            | Display name for this machine     | `TerraPen`    |
   | **Bed width (mm)**  | Plottable X range                 | `220`         |
   | **Bed height (mm)** | Plottable Y range                 | `200`         |
   | **Origin**          | Where the machine home is         | `Bottom-left` |
   | **Pen type**        | Controls the pen-up/down commands | `Solenoid`    |

3. **Origin options:**

   | Origin         | Description                                          |
   | -------------- | ---------------------------------------------------- |
   | `Bottom-left`  | (0,0) at bottom-left — most common FluidNC default   |
   | `Top-left`     | (0,0) at top-left — some laser spindle setups        |
   | `Bottom-right` | (0,0) at bottom-right                                |
   | `Top-right`    | (0,0) at top-right                                   |
   | `Center`       | (0,0) at centre; bed coordinates run from −½W to +½W |

4. **Pen type** automatically fills in sensible defaults for the pen commands:

   | Pen Type | Pen Up  | Pen Down | Down Delay | Up Delay |
   | -------- | ------- | -------- | ---------- | -------- |
   | Solenoid | `M3S0`  | `M3S1`   | `50 ms`    | `0 ms`   |
   | Servo    | `G0Z15` | `G0Z0`   | `0 ms`     | `0 ms`   |
   | Stepper  | `G0Z15` | `G0Z0`   | `0 ms`     | `0 ms`   |

   Use the **⇕ Swap** button if your solenoid wiring is reversed. Use **↺ Reset** to restore type defaults after manual edits.

5. Set the motion defaults used elsewhere in the app:

   | Field                   | Description                                            |
   | ----------------------- | ------------------------------------------------------ |
   | **Pen-down delay (ms)** | Delay inserted after pen-down before XY drawing starts |
   | **Pen-up delay (ms)**   | Delay inserted after pen-up before rapid travel begins |
   | **Draw speed (mm/min)** | Default drawing speed (feedrate) for generated G-code  |
   | **Jog speed (mm/min)**  | Default speed for jog-panel moves                      |

   These values become the machine defaults. You can still override the delays and draw speed per job from the **Generate G-code** dialog.

   For servo and stepper pens there is also **Puck height (mm)**: the height of a block (a "puck") you can zero the pen on instead of the paper. Leave it empty if you always zero on the paper. See [Zero Z](#zero-z).

6. Fill in the **Connection** section (see connection details in §4).

7. Click **Save Changes**.

8. Click **Set as Active** to make this the working machine. The button is greyed out when the selected profile is already the active one. terraForge remembers the active machine and selects it again the next time it starts.

9. Click **Close**.

![Completed machine config form](../docs/resources/04-machine-config-completed.png)

### Managing Multiple Profiles

- **Copy** — duplicates the selected profile (useful for machines that share the same bed size but differ in connection type).
- **Del** — deletes the selected profile. Disabled while connected.
- **Drag handle (⠿)** — drag rows up/down to reorder the list.
- **↑ Export** — saves all profiles to a `.json` file for backup or sharing.
- **↓ Import** — merges profiles from a `.json` file; duplicates (by ID or name) are skipped.

> **Note:** You cannot edit the **active** profile while the machine is connected. A 🔒 banner appears and its fields become read-only, apart from its Page Position and Paint/Ink Stations (below). Non-active profiles can be edited at any time.

### Page Position

By default the page template sits in the origin's corner of the bed, at X0 Y0, or centred on the bed for a centre origin. If your paper sits somewhere else, you could jog to it and set X0 Y0 there. **Page Position** moves the page to the paper instead, so X0 Y0 can stay at the homed position. That matters if you use [Bed Mesh Compensation](#bed-mesh-compensation-experimental): the mesh is measured from X0 Y0, so it only lines up with the bed while X0 Y0 stays where it was during calibration.

- **Page X** and **Page Y** — how far the paper's corner nearest X0 Y0 is from X0 Y0, in mm along the machine's axes. For a centre origin, it's how far the centre of the paper is from X0 Y0.
- **Use pen position** — jog the pen to that corner of the paper (or its centre, for a centre origin) and click this to fill in Page X and Page Y. You need to be connected to this profile's machine, with X0 Y0 where you normally keep it.
- Beside the button, terraForge says whether the page shown on the canvas fits on the bed at this position.

The page outline, the paper fill, **Align to template** and G-code page clipping all follow the page position, and new imports are placed on the page. Artwork already on the canvas stays where it is, so move it onto the page after you change the position. Like the stations, the page position can be edited and saved while the machine is connected.

For machines without end stops, choose a repeatable place for X0 Y0, such as a corner stop or a mark on the bed. Set X0 Y0 there every time and use Page Position for the paper. A small difference in where you set X0 Y0 moves everything together and makes no real difference to a bed mesh.

### Paint/Ink Stations (Experimental)

Each profile has its own list of ink service stations — where that machine's pen is primed and wiped, or its brush dipped and washed — under **Paint/Ink Stations → Station List**, at the end of the profile. A station's position is in that machine's coordinates, in mm. A profile with no stations of its own uses a default set.

- **Add** creates a dip station; **Remove** deletes one.
- **Test** raises the pen and moves it to the station. It works only for the profile of the machine you are connected to.
- Changes take effect when you click **Save Changes**. Stations can be edited and saved while the machine is connected, so you can move a station, test it and move it again.

Stations are exported and imported with their profile. See [Ink/Brush Service](#inkbrush-service-section-experimental) for how they are used in a job.

> **Upgrading:** earlier versions kept one station list for the whole application. The first time this version starts, that list is copied into every existing profile.

### Bed Mesh Compensation (Experimental)

If the bed, or the board the paper sits on, is not perfectly flat, a pen that just touches the paper in one corner can lift off or press too hard in another. Bed mesh compensation measures the pen height at a grid of points across the bed, and generated G-code then raises or lowers the pen as it draws so that it follows the surface.

It works by adjusting Z, so the profile's **Pen up** and **Pen down** commands must both move Z (for example `G0Z5` / `G0Z0`, as servo and stepper pens use). It is not available for solenoid pens that switch with `M3`/`M5` or similar.

Select the profile and expand **Bed Mesh Compensation → Configure Mesh**. It shows the profile's current mesh (its name, number of points and the date it was made), or _No mesh set_. To calibrate, connect to the machine and select its profile.

![Bed Mesh Compensation in a machine profile, with a saved mesh](../docs/resources/33-bed-mesh-section.png)

Click **Calibrate…** (or **Recalibrate…**) to open the calibration wizard. It has four steps:

1. **Choose the number of calibration points** — give the mesh a name and set **X points** and **Y points** (2–32 each; 3 × 3 to start with). The preview shows where the points fall on the bed, which point is probed first, and where X0 Y0 is. More points follow an uneven bed more closely, but take longer to probe.

   ![Step 1: choosing the number of points](../docs/resources/34-bed-mesh-wizard.png)

2. **Set the home position (origin)** — the points are measured from X0 Y0, so it must be in the right place first. Choose one of:
   - **Home Automatically** — for machines with end stops. Raise the pen clear of the bed and press **Run Homing**. Homing does not move X0 Y0, so if it was left somewhere else by an earlier session, terraForge says so: choose **Set X0 Y0 at home**, or **Keep X0 Y0 where it is**.
   - **Home Manually** — for machines without end stops. Lift the pen clear, jog it over the bed's origin corner and press **Set Zero**, or press **X0 Y0 is already set — keep it**.

   **Next** moves the pen at jog speed to the first point, at its current height, so make sure the pen is raised clear of the bed first.

   ![Step 2: homed automatically, with X0 Y0 at the home position](../docs/resources/35-bed-mesh-origin.png)

3. **Probe the bed** — at each point, use the pen buttons to lower the pen until it just touches the bed, then press **Record point**. The pen moves on to the next point. The first point sets the reference height, and every other point is recorded as an offset from it. If a move was stopped before it arrived, press **Move to point _N_** to send it there again.

   ![Step 3: probing point 6 of 12](../docs/resources/36-bed-mesh-probe.png)

4. **Review the mesh** — a heat map and a table of the offsets. Click **Save and enable** to keep the mesh and switch compensation on, **Save** to keep it with compensation off, or **Discard**.

   ![Step 4: the probed offsets as a heat map](../docs/resources/37-bed-mesh-review.png)

While the wizard is moving the machine, **Cancel** becomes **Stop**, which stops the machine at once. To change an earlier step, click it in the list of steps at the top; the points probed so far are discarded.

Once a mesh is saved, **Enable bed mesh compensation** switches it on or off. While it is on, generated G-code follows the mesh: the pen-down height is adjusted point by point, interpolated between the probed points, and long lines are split where they cross the mesh grid so they follow it too. G-code made while it was off, or before the mesh was calibrated, is not compensated, so generate it again after you change the mesh.

The mesh is measured from X0 Y0, so it only lines up with the bed while X0 Y0 stays where it was during calibration. If you set X0 Y0 at the paper instead, the corrections move with it and land on the wrong part of the bed. Keep X0 Y0 at the homed position and place the paper with [Page Position](#page-position) instead. A mesh calibrated with **Home Automatically** records where X0 Y0 was. If X0 Y0 has moved more than 1 mm from there when you start a job with compensation on, terraForge asks before starting.

The mesh belongs to the profile, so it is exported and imported along with it.

### Application Configuration

Open the Settings dialog and select **Application Configuration**.

![Application Configuration tab showing the Units, Logging, Console and Canvas sections](../docs/resources/24-app-config-pass-setting.png)

The settings are grouped into sections:

- **Units** — **Millimetres (mm)** or **Inches (in)** for the workspace: the rulers, grid, object sizes and positions, page margin, G-code options, jog panel and position readout. Machine setup (the Machine Configurations page) and G-code itself are always in millimetres. You can also switch by right-clicking a ruler.
- **G-code Pass Settings** — **Enable per-path pass overrides in the Properties panel**
- **Logging** — **Enable debug command logging in console**, which shows low-level command transport details. Keep it off for normal use.
- **Console**
  - **Show date and time on console lines**
  - **Show machine coordinates alongside work coordinates** — shows machine coordinates (MPos) in brackets after the work position in the console header.
  - **Console history** — how many lines the console keeps before dropping the oldest, from 100 to 10,000 (500 by default). **Copy** and **Export** include all of them.
- **Canvas** — **Show imported SVG colours on canvas**
- **Vinyl Cutting Mode** — **Enable vinyl cutting features (Experimental)**
- **Bitmap Import** — **Enable bitmap import (Experimental)**; see [§9 Bitmap Images](#9-bitmap-images-experimental)
- **Paint/Ink Brush Mode** — **Show station markers on plot canvas (Experimental)** draws the active machine's ink service stations on the bed preview
- **Renderer Plugins** — see [Renderer Plugins](#renderer-plugins)

When **Enable per-path pass** is **off** (default), pass settings are managed at the layer/colour level only. When **on**, individual path rows also expose per-path pass settings.

When **Enable vinyl cutting features** is on, the app exposes drag-knife default settings in Application Configuration and a dedicated **Vinyl** tab in the **Generate G-code** dialog.

---

## 4. Connecting to Your Machine

### Wi-Fi Connection

1. Ensure your FluidNC controller is on the same network as your computer.
2. Select your machine profile from the **Machine** dropdown in the toolbar (disabled while connected).
3. In the Machine Config dialog's **Connection** section:
   - Set type to **Wi-Fi**
   - Enter the **Host / IP** (e.g. `fluidnc.local` or `192.168.1.50`)
   - Leave **HTTP port** as `80` unless your setup differs
   - **WS port override** — leave blank for FluidNC 4.x (auto-detected). Enter `81` only for older ESP3D-based firmware
4. Click **Connect** in the toolbar.

![Toolbar showing Connect button](../docs/resources/05-toolbar-connect.png)

The connection status indicator (top-right of toolbar) shows:

| Indicator                        | Meaning                                |
| -------------------------------- | -------------------------------------- |
| ⚫ Grey dot + "Offline"          | Not connected                          |
| 🟢 Green dot + "Connected"       | Connected, WebSocket live              |
| 🟡 Amber pulsing + "Connecting…" | Connected but WebSocket not yet active |

A notification follows the connection as it is made:

| Notification                       | Meaning                                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Connecting to _host_…**          | Looking for the machine on the network                                                                     |
| **Waiting for _host_ to respond…** | The machine was found; waiting for its first message over the WebSocket                                    |
| **Connected** (green ✓)            | The machine has answered. Only now is it really connected                                                  |
| **Connection failed** (red !)      | The machine could not be found; the reason is on the second line                                           |
| **No response from _host_** (red !) | The machine was found but said nothing for 20 seconds. terraForge keeps trying until you click Disconnect |

Click the **✕** on the notification while it is still running to give up the attempt. Once the machine has been found, **Disconnect** in the toolbar does the same.

### USB Serial Connection

1. Set the connection type to **USB** in the Machine Config dialog.
2. Select the serial port from the dropdown (auto-populated from available ports), or type the path manually (e.g. `COM3` on Windows, `/dev/ttyUSB0` on Linux).
3. The baud rate is fixed at **115200** (FluidNC standard).
4. Click **Connect**. The notification reads **Connected** once the port is open.

### Disconnecting

Click **Disconnect** in the toolbar. The machine selector and config editing are re-enabled immediately.

---

## 5. Importing Files

### Importing SVG Files

#### Supported Elements

terraForge converts these SVG elements to plottable paths at import time:

| Element      | Notes                                                       |
| ------------ | ----------------------------------------------------------- |
| `<path>`     | Full command set: M L H V C S Q T A Z (absolute + relative) |
| `<rect>`     | Rounded corners (`rx`/`ry`) supported                       |
| `<circle>`   |                                                             |
| `<ellipse>`  |                                                             |
| `<line>`     |                                                             |
| `<polyline>` |                                                             |
| `<polygon>`  | Auto-closed                                                 |

#### How to Import

Click **Import SVG** in the toolbar. A file dialog opens filtered to `.svg` files. Select your file.

![Canvas after importing an SVG — shape visible on bed grid](../docs/resources/06-canvas-after-import.png)

terraForge:

1. Reads the SVG's physical size (`width`/`height` attributes with units: `mm`, `cm`, `in`, `pt`, `pc`, `px`). The import appears at **correct real-world scale** by default.
2. Resolves all `transform` attributes (including Inkscape layer matrices) and bakes them into absolute path coordinates.
3. Normalises path coordinates so the object's origin is at its top-left corner.
4. Resolves visible **fill** and **stroke** colours from the SVG, including simple stylesheet rules, so paths can later be grouped **By Colour** in the Properties panel and exported by colour.
5. Preserves fill-only shapes even when they have no visible source stroke. You can later enable **Generate stroke for no-stroke paths** if you want terraForge to plot an outline for those shapes.
6. **Detects sub-layers** — `<g>` elements with an explicit `display` style (e.g. Inkscape layers) become collapsible sub-layers in the Properties panel. Their initial visibility matches the source SVG.
7. Places the import in the origin's corner of the bed, or in the middle of the bed when the machine has a centre origin.
8. Shows a notification message on completion.

#### Physical Size Handling

| SVG unit        | Conversion           |
| --------------- | -------------------- |
| `mm`            | Direct (exact)       |
| `cm`            | × 10                 |
| `in`            | × 25.4               |
| `pt`            | × 25.4 / 72          |
| `pc`            | × 25.4 / 6           |
| `px` / unitless | × 25.4 / 96 (96 DPI) |

If the SVG has no physical units, 1 SVG user unit = 1 mm.

---

### Importing PDF Files

Click **Import PDF** in the toolbar. A dialog opens filtered to `.pdf` files.

terraForge extracts vector paths from each page using the page’s PDF operator list. Supported operators: moveTo, lineTo, curveTo (all three PDF curve variants), closePath, and rectangle.

**What gets imported:**

- Vector art, technical drawings, paths created by Inkscape, Illustrator, etc.
- Each page with vector content becomes a separate import named `filename_p1`, `filename_p2`, …
- Pages with no vector content are silently skipped
- Raster images embedded in the PDF are ignored

**Scale:** PDF coordinates are in points. terraForge applies `25.4 ÷ 72 ≈ 0.353 mm/pt` so the imported paths appear at their correct real-world physical size.

### Importing G-code Files

Click **Import G-code** in the toolbar. A dialog opens filtered to all recognised G-code extensions (`.gcode`, `.nc`, `.g`, `.gc`, `.gco`, `.ngc`, `.ncc`, `.cnc`, `.tap`). The file is read from your local disk, parsed, and displayed as a toolpath overlay on the canvas. It is automatically queued as the job file (labelled 🖥 with “(local — will upload)”). When you click **Start job**, terraForge uploads it to the SD card root first, then runs it.

### Importing Images (Experimental)

When bitmap import is enabled, **Import** also accepts PNG, JPEG and WebP images, which a renderer turns into plottable lines or dots. See [§9 Bitmap Images](#9-bitmap-images-experimental).

---

## 6. Working on the Canvas

### Canvas Overview

![Canvas with SVG import selected, showing bounding box and handles](../docs/resources/07-canvas-selected.png)

The canvas shows:

- **Bed grid** — 10 mm minor lines, 50 mm major lines (in inches: a line every inch, with a major line every 6 in). The **grid** button beside the page template controls in the toolbar shows or hides it.
- **Origin marker** — red dot at (0, 0) in machine coordinates
- **Rulers** — X ruler (bottom edge for bottom-left origin, top edge for top-left), Y ruler (left edge); adaptive tick density; origin labelled in red. The square where the rulers meet shows the current unit. Right-click either ruler to switch between millimetres and inches.

![Right-clicking a ruler to choose millimetres or inches](../docs/resources/31-ruler-units.png)
- **Imported objects** — shown in blue; selected object shown in brighter blue with a red dashed bounding box
- **G-code toolpath overlay** — rapids in dashed grey, cuts in solid blue

### Dark / Light Theme

Click the **🌙 / ☀️** (Moon / Sun) button at the right end of the toolbar to toggle between dark and light themes. The preference is remembered across sessions.

### Zoom and Pan

| Action                           | Effect                          |
| -------------------------------- | ------------------------------- |
| **Mouse wheel**                  | Zoom in / out centred on cursor |
| **Ctrl+Shift++**                 | Zoom in                         |
| **Ctrl+Shift+−**                 | Zoom out                        |
| **Middle-mouse drag**            | Pan                             |
| **Space + left-drag**            | Pan (Space-to-pan mode)         |
| **⊡ button** (canvas overlay)    | Fit bed to viewport (Ctrl+0)    |
| **+/− buttons** (canvas overlay) | Zoom in / out                   |

The **zoom % badge** (bottom-left of canvas) shows the current zoom level.

The **⊡ (fit to view)** button highlights red when the view is actively fitted. The bed re-fits automatically on window resize while in fitted mode.

![Canvas overlay controls — zoom buttons, fit button, zoom % badge](../docs/resources/08-canvas-overlay.png)

### Moving an Object

Click and drag any part of an imported SVG to move it. The object is clamped so its far edge cannot leave the bed boundary.

![Object being dragged near bed edge](../docs/resources/09-canvas-dragging.png)

### Scaling an Object

Click an object to select it. Eight **circular handles** appear at the corners and midpoints of the bounding box. Drag any handle to scale uniformly. Scaling is clamped to the bed boundary.

![Selected object with scale handles visible](../docs/resources/10-canvas-scale-handles.png)

Cursor changes match the handle position:

| Handle                   | Cursor            |
| ------------------------ | ----------------- |
| Corners (tl, tr, bl, br) | Diagonal resize   |
| Midpoints (t, b)         | Vertical resize   |
| Midpoints (l, r)         | Horizontal resize |

On a rotated object, each handle shows the resize arrow closest to the direction it pulls on screen. A handle always grows the object when dragged outward, whatever the rotation.

The cursor stays the same until you release the mouse, even if the pointer passes over another object or a panel while you drag. Rotating and panning work the same way.

### Rotating an Object

A **rotation handle** (filled circle) appears above the top-centre of the bounding box when an object is selected. Drag it to rotate freely. The bounding box and all eight scale handles track the rotation.

For precise angles, use the **Rotation** numeric input in the Properties panel. Rotation snaps automatically to 0° / 45° / 90° / 135° / 180° / 225° / 270° / 315° when within 3° of a preset.

### Deleting an Object

Select the object and press **Delete** or **Backspace**, or click the **✕** button that appears near the top-right corner of the selected object's bounding box.

### Deselecting

Press **Escape**, or click an empty area of the canvas.

### Selecting Multiple Objects

Press **Ctrl+A** to select all imports simultaneously. All objects show grouped bounding boxes and can be moved, scaled, or rotated together around the group centroid. Press **Ctrl+A** again to cycle: all selected → first single selected → all. Press **Escape** to deselect everything.

### Undo and Redo

terraForge maintains up to **50 undo steps** for changes to the layout: importing, moving, scaling, rotating, deleting and pasting objects; editing an object's or a path's properties; changing layer groups; and changing the page template. Each action that produces a real change is recorded as one step; trivial clicks are not. A value typed or dragged in one go — a number entered digit by digit, a slider, a colour picker — is a single step.

Redo is available until you make a new change.

| Shortcut         | Action                  |
| ---------------- | ----------------------- |
| **Ctrl+Z**       | Undo last canvas change |
| **Ctrl+Shift+Z** | Redo                    |

### Copy, Cut, and Paste

| Shortcut   | Action                                                                 |
| ---------- | ---------------------------------------------------------------------- |
| **Ctrl+C** | Copy selected import (stays on canvas)                                 |
| **Ctrl+X** | Cut (copy and remove from canvas)                                      |
| **Ctrl+V** | Paste — creates a positionally-offset clone with an auto-numbered name |

Pasted objects get names like `logo copy`, `logo copy (2)`, etc.

### G-code Toolpath on Canvas

When a G-code file is loaded for preview (from the File Browser or Import G-code):

- **Grey dashed lines** = rapid moves (pen up)
- **Solid lines** = cut moves (pen down)

By default, cut moves are drawn in the colours of the original SVG paths, which terraForge records in comments when it generates G-code — useful for checking layer and colour ordering. G-code itself has no colour, though: a plotter draws a whole file with whichever pen is loaded. To see the toolpath as it will actually be drawn, turn off the palette button on the G-code row in the Properties panel. Cut moves are then drawn in one colour: blue, or the page's **pen colour** when a page template is shown (see [Paper and Pen Colours](#paper-and-pen-colours)).

Cut moves are drawn at the width of the pen (0.5 mm unless you change it), so you can judge how dense the plot will look, or as thin hairlines. Both are set in the Properties panel (see [G-code Toolpath Properties](#g-code-toolpath-properties)).

Click the toolpath to select it. A blue dashed bounding box appears. Press **Delete** or click the **✕** button on the toolpath to remove the preview.

### Live Plot Progress

During an active job, the canvas shows a real-time progress overlay on top of the toolpath:

- **Red lines** — cut moves the machine has already completed
- **Orange lines** — rapid moves already traversed

The overlay tracks the machine’s reported work position, projecting it onto the nearest G-code segment so the trace stays on the correct path even with sparse position updates.

### Pen Position Crosshair

A **✛ crosshair** tracks the machine’s current work position on the canvas whenever a connection is active — even when no job is running. It is WCO-corrected (work-coordinate offset applied) and renders at a fixed screen size so it stays visible at any zoom level.

Its look shows whether the machine has been told to hold the pen up or down:

| Look | Meaning |
|---|---|
| Green crosshair | Pen raised |
| Red crosshair with a filled centre dot | Pen lowered |
| Grey crosshair | Pen up/down can't be worked out from this machine's pen commands |

terraForge works this out by comparing the status report with the machine's **Pen Up** and **Pen Down** commands. Commands that move Z (servo, stepper, `G53` software solenoid) are read from the Z position, whichever way Z points: the crosshair shows lowered only when Z is at the pen-down height or within 0.2mm of it, and raised anywhere above that. With a bed mesh switched on, the pen-down height is shifted by the mesh offset under the pen, as jobs generated with the mesh do; the plain pen-down height (a jog, or a file made without the mesh) still counts as lowered too. `M3`/`M4` commands with different `S` values (hardware solenoid) are read from the reported spindle value. Commands it can't see in the status report — the same Z for both, `M5`, digital outputs such as `M62`/`M63`, macros — show grey.

This is the **commanded** state, not the pen's physical position. FluidNC has no sensor on the pen, so a pen that is missing, zeroed too high, or stuck still shows as lowered. Use it as a guide, not as proof the pen is touching the paper.

---

## 7. The Properties Panel

The Properties panel (right side) lists all imported SVG objects and, when a toolpath is loaded, also shows G-code details.

![Properties panel showing an import with path list](../docs/resources/11-properties-expanded.png)

### Import Row

Each import shows:

- ![collapsed](../docs/resources/chevron-right.png) / ![expanded](../docs/resources/chevron-down.png) — expand/collapse the path list
- ![visible](../docs/resources/eye.png) / ![hidden](../docs/resources/eye-off.png) — toggle visibility (hidden imports are excluded from G-code)
- **Name** — double-click to rename inline (Enter to confirm, Escape to cancel). The name is used as the G-code save filename.
- **Np** — path count
- **✕** — delete the entire import

### Numeric Fields (when selected)

Click an import row to select it and reveal the numeric editors:

| Field        | Description                                      |
| ------------ | ------------------------------------------------ |
| **X (mm)**   | Horizontal position of the import’s left edge    |
| **Y (mm)**   | Vertical position of the import’s bottom edge    |
| **W (mm)**   | Width in mm; changing width recalculates scale   |
| **H (mm)**   | Height in mm; changing height recalculates scale |
| **Scale**    | Uniform scale factor (1 = 100%)                  |
| **Rotation** | Angle in degrees; type or use CCW/CW buttons     |

All position/size fields clamp to the bed boundary automatically.

![Properties panel with numeric fields visible for a selected import](../docs/resources/12-properties-numeric.png)

### Alignment Controls

The alignment icon row (left/center/right and top/center/bottom) aligns the selected import within a chosen frame:

- **Bed (default):** aligns to the full machine bed extents.
- **Template mode:** enable **Align to template** to switch alignment to the active page template.
- **Page / Margin target:** choose **Page** to align to the page rectangle, or **Margin** to align to the inset printable rectangle.

If no page template is selected, **Align to template** is disabled and alignment stays bed-based.

### Aspect Ratio Lock

The **🔒 padlock** icon between the W and H fields controls aspect ratio:

- **Locked (default):** W and H change together via a shared scale factor. Drag handles also maintain the ratio.
- **Unlocked:** W and H can be set independently, storing separate `scaleX` / `scaleY` values. Drag handles restore uniform scale when you next resize.

### Scale Shortcuts

Two buttons appear below the Scale input:

- **⊞ Fit to bed** — scales the import as large as possible while keeping it within the bed boundary, then repositions it at the bed origin.
- **⊟ 1:1 reset** — restores scale to 1 (1 SVG user unit = 1 mm).

### Rotation Controls

| Control              | Action                                                             |
| -------------------- | ------------------------------------------------------------------ |
| **Angle input**      | Type any value; press Enter or click away to apply                 |
| **CCW / CW buttons** | Rotate counter-clockwise / clockwise by the configured step amount |
| **Step flyout**      | Click the step label to choose ±5° / ±15° / ±45°                   |
| **Snap**             | Rotation snaps to 0°/45°/90°…315° when within 3° of a preset       |

### Stroke Width

**Stroke width** sets how thick the import's lines are drawn on the canvas. Set it to the width of your pen for a realistic preview. Drag the slider, which moves in finer steps at the thin end, or type any width from 0.01 to 100 mm. It changes how the import looks on screen only — it does **not** change G-code output.

**Hairline preview** draws outlines and hatching as thin lines that stay the same width on screen at any zoom, instead of at the pen's width. Use it to check the geometry of dense drawings, where lines drawn at the real pen width run together. It does not change G-code output either.

Both settings are shared: changing them on an import in a layer group applies them to the whole group, and changing them on an ungrouped import applies them to all ungrouped imports. Bitmap imports have the same controls, and their rendered drawing is previewed at this width.

### Stroke Outlines

The Properties panel also includes two outline-related toggles for each import:

- **Stroke outlines** — master enable/disable for plotting outlines from that import.
- **Generate stroke for no-stroke paths** — when enabled, terraForge will also plot an outline for source shapes that only had a fill and no visible stroke.
- **Plot points (circles)** — when enabled, terraForge adds a single pen tap at the geometric centre of each circle in that import.

This is useful for artwork imported from design tools that use fills heavily. Fill-only geometry can still contribute hatch lines or colour-group exports even if outline generation stays off.

**Plot points (circles)** is intended for stippling workflows where SVG source files use small circles to represent dots (SVG has no native point primitive). Enabling this option does **not** replace normal circle output: circle stroke outlines and/or fill-derived hatch lines are still generated when their respective options are enabled.

### Centre Marker

Ticking **Centre marker** displays a crosshair (+) at the geometric centre of the selected import. The marker renders at a constant screen size at all zoom levels.

### Hatch Fill

Hatch fill generates evenly-spaced parallel lines across closed filled shapes — useful when the pen can only draw strokes and you want to shade an area.

| Field       | Description                                                  |
| ----------- | ------------------------------------------------------------ |
| **Enable**  | Checkbox — generates hatch lines and includes them in G-code |
| **Spacing** | Distance between hatch lines (mm, default 2 mm)              |
| **Angle**   | Angle of hatch lines in degrees (default 45°)                |

Hatch lines are regenerated automatically when you scale the import so physical spacing is always preserved.

### G-code Toolpath Properties

When a G-code toolpath is selected on the canvas (loaded from the File Browser or via Import G-code), the Properties panel shows:

![A G-code toolpath on the canvas, with its details and preview controls in the Properties panel](../docs/resources/27-toolpath-properties.png)

| Field             | Description                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------- |
| **Filename**      | Source file name                                                                          |
| **Size**          | File size (B / KB / MB)                                                                   |
| **Lines**         | Total G-code line count                                                                   |
| **Feedrate**      | First `F` command in the file (mm/min)                                                    |
| **Est. duration** | Estimated plot time (path length ÷ feedrate) — shown as `15 s`, `3 m 45 s`, or `1 h 22 m` |
| **Opacity**       | How strongly the toolpath is drawn on the canvas                                          |
| **Width**         | The pen width the cut moves are drawn at (0.5 mm by default)                              |
| **Hairline**      | Draws the cut moves as thin lines of constant on-screen width instead                     |

**Opacity**, **Width** and **Hairline** change the preview only, and last until terraForge is closed. Rapid moves are always thin dashes.

To read the G-code itself, click the **file icon** on the toolpath's row. A read-only text view of the file opens. A file on your computer is read from disk, and a file on the machine is fetched from the controller. Use **Download** to save a copy, and **Close** (or **Escape**) to close it.

![The G-code text view](../docs/resources/28-gcode-text-preview.png)

### Per-Path Controls

Expand an import (![collapsed](../docs/resources/chevron-right.png)) to see its paths. The view adapts depending on whether the source SVG contained detectable sub-layers:

At the top of an expanded import, use **By Layer** / **By Colour** to switch between source-layer organisation and colour-based organisation.

#### Colour view

When **By Colour** is selected, paths are grouped by their detected source colour. Each colour row shows:

- A swatch showing the detected colour
- An eye toggle that enables/disables that colour group's plotted content
- An expand/collapse control for the paths in that colour group

Colour groups can include stroke paths, fill/hatch paths, or both. A path may appear in more than one colour group when its stroke colour and fill colour differ.

### Pass Settings (Multiple Passes)

Layer and colour rows include a small **repeat** icon. Click it to open a pass-settings flyout.

![By Colour group pass settings flyout](../docs/resources/23-pass-settings-flyout.png)

Each flyout includes:

- **Passes** — repeat count (1 to 99)
- **Mode**
  - **Repeat** — repeat in the same direction
  - **Backtrack** — alternate forward and reverse tracing
  - **Pen Lift** — lift pen between passes

If **Enable per-path pass overrides in the Properties panel** is enabled in **Settings → Application Configuration**, path rows also show a repeat icon with per-path pass controls.

### Pass Precedence (Layer/Colour vs Path)

Pass settings are stored directly on paths. In practice:

- Editing a **layer/colour** pass setting writes that value to every path in that group.
- Editing an individual **path** writes only that path.
- The **last change wins** for that path.

Example: if a path is set to 7 passes, then its layer is set to 2 passes, that path becomes 2 (not 14).

#### Layered view (SVG had sub-layers)

Paths are organised under their source layer. Each **layer row** shows:

- ![collapsed](../docs/resources/chevron-right.png) / ![expanded](../docs/resources/chevron-down.png) — expand/collapse the paths within that layer (collapsed by default)
- ![visible](../docs/resources/eye.png) / ![hidden](../docs/resources/eye-off.png) — toggle visibility for **all paths in the layer**. Layers that were hidden in the source SVG start in the hidden state.
- **Name** — the layer label (from `inkscape:label`, the element `id`, or a positional fallback)
- **Np** — number of paths in the layer

Expand a layer row to see its individual paths. For each path:

- ![visible](../docs/resources/eye.png) / ![hidden](../docs/resources/eye-off.png) — show/hide this path independently of its layer
- **Name** — path label or short id
- **✕** — remove only this path from the import

Paths that do not belong to any detected layer are listed below the layer rows.

#### Flat view (no sub-layers detected)

All paths are listed directly. For each path:

- ![visible](../docs/resources/eye.png) / ![hidden](../docs/resources/eye-off.png) — show/hide the path. Hidden paths are excluded from G-code.
- **Name** — label from the SVG, or a short UUID
- **✕** — remove only this path from the import

Layer (and path) visibility is respected when generating G-code — hidden layers and hidden paths are excluded automatically.

In colour view, toggling a row changes the relevant plotted role for that path:

- Stroke-colour rows enable/disable path outlines
- Fill-colour rows enable/disable hatch/fill output

---

## 8. Layer Groups

Layer groups organise imports by pen — ideal for multi-pen or multi-colour plots where each pen traces a different set of paths.

![Properties panel showing layer groups](../docs/resources/13-layer-groups.png)

### Creating a Group

Click **+ Add group** at the bottom of the Properties panel sidebar. A new group appears with a default name and colour.

### Renaming and Colour

Click the group name to edit it inline. Click the colour swatch to choose a new colour. The colour is used as the stroke tint for all member imports on the canvas.

### Assigning Imports to a Group

Drag any import row from the ungrouped list into a group header. Drag it back out to ungroup it.

### Group Selection and Transforms

Click a group header row to select the entire group. Drag, scale, and rotate operations apply to all members simultaneously, transforming around the group centroid.

### Generating G-code Per Group

When layer groups are defined, you can generate a separate G-code file for each group from the G-code options dialog. Each file is named after the group (e.g. `red_layer.gcode`, `blue_layer.gcode`). Imports not assigned to any group are collected into a single additional file.

When source SVG layers are present, you can also export one file per SVG layer. In that mode, each file is named from the source import name plus the layer name so that identically named layers from different imports do not collide.

---

## 9. Bitmap Images (Experimental)

> **Note:** Bitmap import is experimental and subject to change. It is off by default.

terraForge can turn a photo or other image into lines a plotter can draw. You import the image, choose a **renderer** (the drawing style — a spiral, rings, a halftone and so on), and terraForge draws the image in that style. The result is regular plottable geometry: it is previewed on the canvas and turned into G-code like any SVG.

### Turning It On

Open the Settings dialog, select **Application Configuration**, and tick **Enable bitmap import** in the **Bitmap Import** section. A **Renderer Plugins** section also appears there (see [Renderer Plugins](#renderer-plugins)).

### Importing an Image

Use **Import** as for any file and choose a **PNG**, **JPEG** or **WebP** image. The image is placed on the bed and rendered with the default renderer.

A very high-resolution image is stored at no more than 10 pixels per millimetre of its size on the bed — finer detail than that cannot be drawn by a pen. Its physical size is unchanged.

### The Renderer Panel

Select the image to see its settings in the Properties panel.

- **Renderer** — the drawing style. Each renderer has its own settings below the list.
- **Status** — what the renderer is doing:

| Status               | Meaning                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------- |
| **Pending**          | A setting changed; rendering starts once you pause                                          |
| **Rendering**        | The image is being drawn                                                                    |
| **Ready**            | The preview matches the settings                                                            |
| **Failed**           | The renderer reported an error (shown below the status)                                     |
| **Renderer updated** | The renderer has changed since this image was drawn. Click **Re-render** to use the new version; until then the existing drawing is kept and plotted as shown |

Rendering runs in the background, so you can keep working while it does. Amber notes below the status (for example, that a render reached its point limit) tell you when the result is not exactly what the settings asked for.

### Built-in Renderers

| Renderer                  | Draws the image as…                                                     |
| ------------------------- | ----------------------------------------------------------------------- |
| **Spiral amplitude**      | One spiral whose wave gets taller where the image is dark                |
| **Circular tone rings**   | Concentric rings, waved by tone                                          |
| **Row & diagonal lines**  | Parallel lines, waved by tone                                            |
| **Concentric boxes**      | Nested rectangles, waved by tone                                         |
| **Concentric polygons**   | Nested polygons with a chosen number of **Sides**                        |
| **Radial burst**          | Rays from a centre point, waved by tone                                  |
| **Isometric grid**        | A triangular grid of lines, waved by tone                                |
| **Dot halftone**          | Dots whose size follows tone, on a hexagonal grid                        |

The line renderers (all but **Dot halftone**) share these settings:

| Setting               | Effect                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------- |
| Spacing               | Distance between neighbouring lines, rings or turns (mm)                                 |
| **Light tooth (mm)**  | Length of one wave cycle where the image is light                                        |
| **Tone → frequency**  | How much faster the wave cycles in dark areas. 0 keeps the cycle length fixed            |
| **Amplitude (mm)**    | How far the wave swings at full darkness                                                 |
| **Waveform**          | Triangle, square, sawtooth or sine                                                       |
| **Angle (°)**         | Rotates the pattern                                                                      |
| **Origin X / Y (%)**  | Where the pattern is centred, as a percentage of the image                               |
| **Clip to image**     | Stops lines at the image edge                                                            |
| **Peak clip (%)**     | Flattens wave peaks above this percentage of the amplitude                               |

**Dot halftone** has **Cell spacing (mm)** (distance between dot centres) and **Dot scale** (how large dots can grow).

### Tone

Every renderer has a **Tone** section that prepares the image before it is drawn:

- **Auto levels** — stretches the image's tones so its darkest part becomes full black and its lightest full white.
- **Contrast** — above 1 strengthens the difference between light and dark; below 1 softens it.
- **Smoothing (mm)** — blurs away detail finer than this, so lines follow the image's shapes rather than its grain. 0 turns it off.

### Show

- **Source** — shows the original image beneath the drawing, with an opacity slider. Useful for lining things up; it is never plotted.
- **Preview** — shows the drawing, with its own opacity slider.

The preview is drawn at the pen's real width (the import's **Stroke Width**), so zoomed out it shows how dense the plot will really be. Set the stroke width to match your pen for the most faithful preview.

### Colour Separation

Colour separation splits a colour image into several **inks**, each drawn by its own pen. Each ink is rendered separately with the chosen renderer, and the preview shows the inks combined.

Choose a mode under **Colour separation**:

| Mode                               | Inks                                | Use for                                                       |
| ---------------------------------- | ----------------------------------- | ------------------------------------------------------------- |
| **None**                           | One pen                             | Single-colour drawings                                        |
| **RGB (light inks on dark paper)** | Red, green, blue                    | Light, metallic or gel pens on black card                     |
| **RGB (white paper)**              | Red, green, blue                    | Red, green and blue pens on white paper                       |
| **CMY**                            | Cyan, magenta, yellow               | Colour on white paper with three pens                         |
| **CMYK**                           | Cyan, magenta, yellow, black        | As CMY, with a black pen for darks and greys                  |
| **Custom palette**                 | Your own colours                    | Whatever pens you own                                         |

**Custom palette:** click **Add colour** to add a pen, then set its colour and name. Choose the colour to match the pen as closely as you can — terraForge works out how much of each pen to use so that, together, they look as much like the image as those pens can. Colours the pens cannot mix come out as the nearest mix they can make: blue and yellow pens give greens as olive, for example.

**Offset each ink:** when on (the default), each ink's pattern is shifted from the others' — like the different screen angles used in colour printing — so the pens draw beside each other rather than over each other's lines. Turn it off to draw every ink on one shared pattern. The option only appears for renderers that support it.

**Paper colour:** when a page template is shown, inks are worked out for its paper colour (see [Paper and Pen Colours](#paper-and-pen-colours)). On light paper, inks darken it, as transparent inks do. On dark paper, inks lighten it, as light gel or paint pens do on black card — so light pens are placed where the image is bright, and dark areas are left bare.

### Plotting a Bitmap

- **One file per pen:** in the G-code options, tick **Split output into separate files** and choose **Export one file per colour group** (see [Output section](#output-section)). Each ink becomes its own G-code file, named after the ink (for example `color_cyan.gcode`, or `color_fineliner_blue.gcode` for a custom swatch named "Fineliner blue"), ready to plot with that pen. Give each ink in a custom palette a distinct colour: inks with the same colour share a file.
- **Leaving inks out:** expand the import in the Properties panel and choose **By Colour**. Each ink is listed with an eye toggle; hidden inks are left out of the G-code — useful for test-plotting one ink, or skipping one you have no pen for.
- **Dots:** for **Dot halftone**, the **Plot points** switch plots each dot as a single pen tap at its centre instead of drawing its outline.
- **Size and placement:** move, scale and rotate the image like any import. Millimetre settings (spacing, amplitude and so on) apply at the size the image had when it was imported; scaling it afterwards scales the drawing with it, so lines move further apart or closer together. For exact spacing, import at the size you want, or adjust the settings after scaling.

### Renderer Plugins

Extra renderers can be added as plugins. In **Application Configuration → Renderer Plugins**:

- **Install examples** — copies the example plugins into your plugins folder (an example already installed is left alone).
- **Open plugins folder** — opens the folder plugins are installed in.
- **Rescan** — looks for new or changed plugins. A drawing made with a plugin that has since changed shows **Renderer updated**.

Installed plugins appear in the **Renderer** list, and a plugin that could not be loaded is listed under **Rejected** with the reason. To write your own, see the [renderer plugin authoring guide](renderer-plugin-authoring.md).

### Limitations

- Bitmap import is experimental: settings, renderers and results may change between versions. A drawing made with an older version is not changed automatically — it shows **Renderer updated** and keeps its drawing until you re-render.
- Very dense settings (fine spacing on a large image) produce a great many points and can take a while to render and to plot. A render that reaches its point limit says so.

---

## 10. Generating G-code

### The G-code Options Dialog

1. Import one or more SVGs and position them on the bed.
2. Click **Generate G-code** in the toolbar.
3. The dialog opens with tabs: **Paths**, **Options**, **Output**, and (when vinyl features are enabled in Application Configuration) **Vinyl**.

#### Paths section

![G-code Options dialog — Paths section expanded](../docs/resources/14a-gcode-paths.png)

| Option                | Description                                                                      |
| --------------------- | -------------------------------------------------------------------------------- |
| **Optimise paths**    | Nearest-neighbour reorder of all sub-paths to minimise total rapid travel        |
| **Path direction**    | Strategy for path orientation when optimising: minimise travel or respect source |
| **Join nearby paths** | (Experimental) Merge path endpoints within the tolerance to skip pen lifts       |

When **Optimise paths** is enabled, the **Path direction** option controls how the optimiser handles path orientation:

- **Minimize travel by reversing paths** (default) — allows the optimiser to reverse individual paths if the endpoint is closer to the next path's starting point. This reduces total pen travel significantly, especially for hatching. Path reversal only applies during the optimisation phase and does not affect pass-mode semantics (repeat/backtrack/penLift still function as configured).
- **Respect source path direction** — disables path reversal, preserving the original direction of each path as it appeared in the source SVG/import. Use this mode if you are using backtrack-mode passes and want to preserve the forward/reverse pairings created by the layer and path multi-pass option.

> **Note on multi-pass semantics:** When using backtrack mode (which alternates forward and reverse tracing), the multi-pass option creates paired paths. If you select **Minimize travel by reversing paths**, the global optimiser can reorder and reverse these pairs for travel efficiency. If that is undesirable, select **Respect source path direction** to prevent reversal and keep pass-generated direction patterns intact.

When **Join nearby paths** is enabled, a **Tolerance** field appears (default 0.2 mm). Consecutive sub-paths whose endpoint-to-start-point gap is within this tolerance are merged, eliminating the pen-up / rapid / pen-down cycle between nearly-touching strokes.

#### Options section

![G-code Options dialog — Options section expanded](../docs/resources/14b-gcode-options-section.png)

| Option                      | Description                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------- |
| **Lift pen at end**         | Send the pen-up command after the last stroke (recommended)                         |
| **Return to home**          | Rapid to origin (X0 Y0) after the job finishes                                      |
| **Override pen-down delay** | Use a job-specific delay after pen-down instead of the machine default              |
| **Override pen-up delay**   | Use a job-specific delay after pen-up instead of the machine default                |
| **Override draw speed**     | Use a job-specific drawing speed (feedrate) instead of the machine default          |
| **Page clipping**           | Clip G-code to the page/margin boundary (only shown when a page template is active) |
| **Custom G-code**           | Sub-collapsible for custom start/end G-code blocks inserted around the job          |

When a delay or draw-speed override is enabled, the dialog shows both the override value and the current machine default for reference.

#### Vinyl section (EXPERIMENTAL)

> **Note:** The vinyl cutting feature is experimental and subject to change.

| Option                                      | Description                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Generate drag-knife/vinyl-cutter G-code** | Enables blade-offset compensation for drag-knife cutting                              |
| **Generate weed border G-code**             | Adds a rectangular border around the final job bounds to aid weeding                  |
| **Weed border margin (mm)**                 | Border offset from the job bounds; shown when weed border is enabled; applied per job |

The Vinyl tab appears only when **Enable vinyl cutting features** is enabled in **Application Configuration**.

#### Ink/Brush Service section (EXPERIMENTAL)

> **Note:** The ink/brush service feature is experimental and subject to change.

The Ink/Brush Service tab enables automated pen/brush maintenance moves during G-code generation. This is useful for brush painting, ink dipping, and similar workflows that require periodic priming, wiping, or ink replenishment.

![G-code Options dialog — Ink/Brush Service section expanded](../docs/resources/14d-gcode-ink-service.png)

| Option                            | Description                                                                      |
| --------------------------------- | -------------------------------------------------------------------------------- |
| **Ink service mode**              | Choose between two operation modes                                               |
| **Prime-wipe**                    | Prime (press) station followed by wipe station; triggered after travel threshold |
| **Brush-dip**                     | Cyclic dip stations with optional wash cadence; triggered after travel threshold |
| **Service trigger distance (mm)** | Travel distance threshold before visiting a service station                      |

The stations themselves belong to the machine: they are set per profile in **Settings → Machine Configurations → Paint/Ink Stations** (see [Paint/Ink Stations](#paintink-stations-experimental)), and a job uses the stations of the active machine.

**Station configuration (available in both modes):**

| Option              | Description                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Type**            | Station function: `prime` (press for ink priming), `wipe` (brush wipe/clean), `dip` (brush ink dip), `wash` (brush rinse) |
| **Position (X, Y)** | Machine coordinates in mm for the station location                                                                        |
| **Dwell (ms)**      | Contact time at the station after pen-down                                                                                |
| **Action**          | Optional motion recipe performed at this station                                                                          |
| **Enabled**         | Checkbox to include/exclude this station                                                                                  |

**Prime action (prime-wipe mode):**

- **Depth (mm)** — relative plunge depth per press cycle
- **Press count** — number of press repetitions at the station

**Brush motion action (brush-dip and dip stations):**

- **Depth (mm)** — relative plunge depth for the motion
- **Pattern** — motion type: `back-forth` (reciprocal) or `circular` (spiral/loop)
- **Repetitions** — number of pattern cycles
- **Distance (mm)** — pattern amplitude (radius for circular, half-stroke for back-forth)

**Brush-dip mode additional options:**

- **Randomise dip station** — cycle through dip stations in random order instead of sequentially
- **Include wash moves** — visit the wash station periodically during dipping
- **Wash every N dips** — interval (e.g., wash after every 3rd dip)

**Example workflow:**

1. Set mode to **Brush-dip**
2. Create a **Dip** station at X=50, Y=10 with back-forth brush motion (depth 2 mm, 2 repetitions, 1 mm distance)
3. Create a **Wash** station at X=60, Y=10 with circular brush motion (depth 1 mm, 1 repetition, 0.8 mm radius)
4. Set **Service trigger distance** to 15 mm
5. Enable **Include wash moves** and set **Wash every N dips** to 2

During G-code generation, whenever the plotter travels more than 15 mm (rapid), a service move is inserted: the pen descends to the dip station, performs the brush motion, ascends, and continues. After every 2nd dip, the wash station is visited.

#### Output section

![G-code Options dialog — Output section expanded](../docs/resources/14c-gcode-output.png)

| Option                                     | Description                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| **Upload to SD card**                      | Upload the generated file to the machine SD card after generation                         |
| **Create folder for split files**          | Upload split output into a folder named after the job instead of the SD card root         |
| **Save to computer**                       | Open a native save dialog after generation                                                |
| **Split output into separate files**       | Master enable/disable for the split-output radio choices below                            |
| **Export one file per SVG layer**          | Generate a separate G-code file for each detected source SVG layer                        |
| **Export one file per group**              | Generate a separate G-code file for each layer group (multi-colour pen plots)             |
| **Export one file per colour group**       | Generate a separate file for each detected source colour                                  |
| **Export separate hatch files per colour** | Generate hatch-only files per colour; available only when colour-group export is selected |

- At least one output (**Upload** or **Save**) must be selected; the **Generate** button is disabled otherwise.
- When **Upload to SD card** is selected and a machine is connected, the uploaded file is automatically selected as the queued job — **Start job** is immediately ready.
- When not connected, the upload option shows _"(not connected — will be skipped)"_ but remains selectable to pre-configure your preference.
- The split-output modes are mutually exclusive radio choices under the **Split output into separate files** master checkbox.
- **Export separate hatch files per colour** is only available when **Export one file per colour group** is selected.
- **Create folder for split files** is on by default, and can only be used when the output is split and uploaded. The files of a job called `logo` go into `/logo/` on the SD card, so the files of one job stay together. The folder is created if it isn't there yet. A single file (no split) is always uploaded to the SD card root.
- Every file of a split job gets a name of its own. If two would share one — two layer groups with the same name, say — the later file gets a number: `Black.gcode`, `Black_2.gcode` (`Black_opt.gcode`, `Black_2_opt.gcode` for optimised output).
- Per-colour files are named after the colour: a separated bitmap ink's name (`color_cyan.gcode`), a basic colour's name (`color_red.gcode`), or otherwise its hex code (`color_hex-3a6aaa.gcode`). If two different colours would get the same name, each name has its hex code added.

### Persisted Preferences

The dialog remembers your last-used settings in `localStorage`, including join tolerance, per-job overrides, split-output mode, hatch export choice, and output choices. Defaults include: Optimise = on, Join paths = off (tolerance 0.2 mm), Upload to SD = on, Save to computer = off.

### Path Optimisation

When **Optimise paths** is enabled:

1. All visible sub-paths from all imports are collected into a single pool.
2. They are reordered greedily (nearest-neighbour from the current pen position) to minimise total rapid travel.
3. Output is a flat sequence — no per-object grouping.

Optimised filenames append `_opt`: `logo_opt.gcode`, `logo+2_opt.gcode`.

### Save Filename

The default filename in the save dialog is derived from the import name(s):

- Single import: `logo.gcode`
- Multiple imports: `logo+2.gcode` (first name + count of others)
- Optimised: `logo_opt.gcode` / `logo+2_opt.gcode`

When exporting by colour, filenames use a colour-based prefix such as `color_hex-ff0000.gcode`. Hatch-only colour exports use `hatch_<colour>.gcode`.

When exporting by SVG layer, filenames are based on the source import name plus the layer name so layers from different imports remain distinct.

### G-code Header

Every generated file includes a header comment with machine name, bed dimensions, origin setting, optimisation flags (including the active path direction strategy when optimisation is enabled), and a generation timestamp.

Example header:

```gcode
; terraForge G-code
; Machine: TerraPen
; Bed: 220mm × 200mm (Bottom-left origin)
; Optimisation: enabled
; Path dir : minimize travel (reversal enabled)
; Generated: 2026-05-10 14:32:05
```

After the header, a few more comments record what path processing did: how many subpaths went in and came out, the pen-up travel distance before and after optimisation, and how long sorting and joining took. Use them to see how much optimisation saved.

```gcode
; -- Optimised path (98 subpaths) -----------
; Subpaths : 120 in, 98 out
; Travel   : 5321.4 mm -> 1204.8 mm (77.4% less)
; Sort     : 12 ms, 40 reversed
; Join     : 3 ms, 22 merged
```

### Cancelling Generation

While generation is running, a progress notification appears. Click the **✕** on the notification to cancel. The worker stops immediately.

In a split job each file has a notification of its own. Cancelling one cancels the rest of the job: the files already written are kept, and the remaining ones — including any hatch files — are skipped.

### When Generation Fails

A failure is reported on the notification, and the **Generate** button becomes available again.

- **G-code failed** — the reason is on the second line. In a split job the file that failed is skipped and the others are still generated.
- **Could not save _filename_** — the file could not be written to your computer (the folder is read-only, or the disk is full). In a split job the remaining files are still written, and the file is still uploaded if **Upload to SD card** is selected.

---

## 11. The File Browser

The left panel contains two collapsible sections: **INTERNAL** (FluidNC internal flash) and **SDCARD** (SD card). Each section can be independently expanded or collapsed.

![File Browser showing both Internal and SD card sections](../docs/resources/15-file-browser.png)

### Navigation

- **Click a folder** to enter it.
- **↑ button** — go up one directory level.
- **Breadcrumb links** — click any segment to jump directly to that path.
- **↻ button** — refresh the current directory listing.
- **New folder button** (SD card) — creates a folder in the current directory. A name can't contain `\ / : * ? " < > |`, or match something already there. Not available over a USB serial connection.

![The New Folder dialog](../docs/resources/29-sd-new-folder.png)

While a job is running, the listings are not refreshed. The last listing stays on screen with **Paused during job** in the section header, and refreshes once the job ends. Asking some FluidNC versions for a file listing during a job can drop the connection, and the job with it.

### File Operations

For each file in the listing:

| Control                      | Action                                                           |
| ---------------------------- | ---------------------------------------------------------------- |
| **Click file row**           | Select as queued job (highlighted blue); click again to deselect |
| **▶ button**                 | Run the file on the machine immediately                          |
| **🔍 button** (G-code files) | Load toolpath preview onto the canvas                            |
| **↓ button**                 | Download file to local disk                                      |
| **✕ button**                 | Delete file from the machine                                     |

On a folder row, the **✕ button** deletes the folder and everything in it, after asking you to confirm.

![File Browser panel with action buttons](../docs/resources/16-file-row-buttons.png)

**Download dialogs:**

- `.gcode` / `.nc` / `.g` / `.gc` / `.gco` / `.ngc` / `.ncc` / `.cnc` / `.tap` → filtered save dialog
- All other file types → unfiltered save dialog

A download is written to `<name>.part` beside the file you chose, and takes that name only once all of it has arrived. If the download fails or is cancelled, the partial file is removed; a file that was to be replaced is left as it was.

### Uploading Files

Click the **↑ Upload** button in a section header to open a native file dialog (unrestricted file types). The file is uploaded to the current directory. The listing refreshes automatically after upload.

Upload progress is shown in the notification stack. Uploads can be cancelled via the notification's ✕ button.

An upload or download that stops moving for 60 seconds is given up, with a **stalled** error on its notification, instead of waiting for ever.

**Auto-refresh:** The file listing refreshes automatically after an upload, and also whenever FluidNC emits a `[MSG:Files changed]` console message.

### Importing G-code from Your Computer

See [§5 Importing Files](#5-importing-files) for details on importing G-code from your local disk.

---

## 12. Running a Job

The **Job** section lives at the right side of the bottom panel.

![Job panel showing selected file and Start Job button](../docs/resources/17-job-panel.png)

### Selecting a Job File

Pick a file in the File Browser (click its row to highlight it blue). The Job panel shows the filename.

Accepted extensions: `.gcode` `.nc` `.g` `.gc` `.gco` `.ngc` `.ncc` `.cnc` `.tap`

A warning appears if the selected file is not a recognised G-code extension.

### Starting a Job

Click **▶ Start job**. Button is disabled unless a valid G-code file is selected and the machine is connected.

- **SD card file** — runs immediately via the FluidNC `/run` endpoint.
- **Local file (🖥)** — uploads to the SD card root first, then runs. Upload progress is shown in the notification stack.

### Scheduling a Job

To start a job later — overnight, say, or once the ink has dried — click the **clock button** beside **Start job**. Choose when it should start:

- **At** — a time of day. If that time has already passed today, the job starts at that time tomorrow.
- **In** — after a delay, in hours and minutes.

The dialog shows when the job will start and counts down to it. Click **Schedule** to confirm.

![The Schedule Job dialog](../docs/resources/25-schedule-dialog.png)

A file on your computer is uploaded to the SD card straight away, so if the upload fails you find out while you are still at the machine. While the job waits, the **Start job** button is replaced by the job's name, its start time and a countdown. Click **✕** there to cancel the scheduled start.

![The Job panel while a scheduled job waits](../docs/resources/26-scheduled-job.png)

At the start time, terraForge checks that the machine is connected and **Idle** before starting. If it isn't — it was disconnected, another job is running, or it is in an alarm state — the job is not started, and a notification says why.

Things to know:

- terraForge must stay open, and the computer awake, until the job starts. terraForge keeps the computer from going to sleep on its own while a job waits, but closing terraForge, or putting the computer to sleep or shutting it down, means the job won't start as scheduled.
- If the computer was asleep at the start time and wakes up more than a minute late, terraForge asks whether to **Start now** or not to start it.
- Only one job can be scheduled at a time, and it isn't kept when terraForge closes.

### During a Job

![Job panel during a running job](../docs/resources/18-job-running.png)

| Control      | Action                                                     |
| ------------ | ---------------------------------------------------------- |
| **⏸ Pause**  | Sends FluidNC hold command                                 |
| **▶ Resume** | Sends FluidNC resume command (visible only when paused)    |
| **✕ Abort**  | Prompts for confirmation, then sends FluidNC abort command |

**Progress bar:**

- Shows `line N / total (%)` when FluidNC reports line numbers.
- Shows an indeterminate animation when line count is not yet available.
- Labels show **Running** or **Paused** state.

### After a Job

The progress bar disappears. The machine returns to **Idle** state (visible in the console header). The file remains selected so you can re-run without re-selecting.

---

## 13. Jog Controls

Click **Jog** in the toolbar to open the jog panel. The panel floats as an overlay and can be **dragged anywhere on screen** by its grey drag handle at the top.

![Floating Jog Controls panel](../docs/resources/19-jog-panel.png)

### Step Size

Select a step increment: **0.1 / 1 / 10 / 100** mm, or **0.01 / 0.1 / 1 / 10** in when the workspace is set to inches. The active step is highlighted red.

### Postion

- **▲▼◄►** — jog the corresponding axis by the selected step.
- **⌂** — rapid move to origin (G0 X0 Y0).

### Pen

**Pen Up** and **Pen Down** buttons jog the pen axis by the selected step.

- **Solenoid pen type:** Z+ sends the configured `penUpCommand`; Z− sends `penDownCommand`.
- **Servo / Stepper pen type:** Uses incremental jog commands (`$J=G91 G21 Z±dist F{feedrate}`).

### Zero Z

The **Zero Z** button beside the pen buttons sets the pen's current height as Z0 (`G10 L20 P1 Z0`). Lower the pen until it just touches the paper, then click it. It is not available for solenoid pens.

If the profile has a **Puck height** (see [Machine Configuration](#3-first-time-setup--machine-configuration)), Zero Z can also zero on a puck: a block of known height that the pen touches instead of the paper. That way the pen never has to press on the paper itself. Zero Z then has two parts:

- The main part zeroes Z, and shows the Z value it will set: `0` on the paper, or the puck height on a puck.
- The **▾** part opens a menu to choose **Zero on paper (Z0)** or **Zero on puck**.

On a puck, the current Z is set to the puck height (`G10 L20 P1 Z<height>`, or a negative height if the pen-up command moves Z negative), so the paper is still at Z0. The choice is remembered for each machine.

![The Zero Z menu for a machine with a puck height](../docs/resources/32-zero-z-puck.png)

### Feedrate

The **Feedrate mm/min** input controls the speed for all jog moves. Default is 3000 mm/min.

### Homing

Click **Run Homing** in the jog panel (or the **Home** button in the main toolbar) to run the FluidNC homing cycle (`$H`). Make sure the bed is clear before homing.

### Set Zero

Click **Set Zero** in the jog panel to make the current position X0 Y0 in work coordinates (`G10 L20 P1 X0 Y0`), without moving the machine. Z is not changed; use [Zero Z](#zero-z) for that.

### Closing the Jog Panel

Click the **✕** on the panel, or click **Jog** again in the toolbar.

---

## 14. Console & Alarm Handling

The console occupies the left portion of the bottom panel.

![Console panel showing output and command input](../docs/resources/20-console-panel.png)

### Output Log

All messages from FluidNC arrive here in real time:

- WebSocket console output (includes `ok`, `error`, status reports)
- Serial data (same stream behaviour)
- Commands echoed as `> command`
- terraForge system messages in `[terraForge] …` format

The log follows new output while it is scrolled to the bottom. Scroll up to read earlier lines and the log stays where you put it. Click **Jump to latest** to go back to the newest output and follow it again.

![The console scrolled up, with the Jump to latest button](../docs/resources/30-console-history.png)

The console keeps the most recent 500 lines by default. To keep more or fewer, change **Console history** in [Application Configuration](#application-configuration).

### Sending Commands

Type any raw G-code or FluidNC command in the input field at the bottom and press **Enter** or click **Send**. Disabled when not connected.

### Status Indicator

The console header shows:

- **Machine state** badge (`Idle`, `Run`, `Hold`, `Alarm`, etc.)
- **Position** `X:0.00 Y:0.00 Z:0.00` (work coordinates)

### Emergency Stop

The always-visible **E-STOP** button uses the red/yellow emergency-stop styling and is disabled only while disconnected. Click it to issue realtime Feed Hold (`!`), which decelerates the machine to a stop and flushes the motion planner or pauses a running job. It halts drawing, rapid moves, and jogs.

> **Warning:** Feed Hold cannot recover the flushed motion. There is no confirmation dialog so the control remains useful when motion must stop immediately.

### Alarm Handling

When the machine enters **Alarm** state, the state badge becomes a pulsing red button:

> **⚠ ALARM — click to unlock**

Click it to send `$X` (alarm clear / unlock). Use this after homing errors, limit-switch trips, or soft-limit violations.

![Console panel header area](../docs/resources/21-console-alarm.png)

### Firmware Restart

The **⚠ Restart FW** button appears in the console header when connected. Use this only when the controller is stuck (e.g. frozen, unresponsive to commands):

1. Click **⚠ Restart FW**.
2. Confirm the dialog. terraForge sends `[ESP444]RESTART`, which reboots the ESP32.
3. The connection drops immediately. terraForge auto-disconnects.
4. Wait for the controller to finish booting (~5 seconds), then click **Connect**.

> ⚠️ **Note:** This is a hard reboot. Any running job will be aborted.

### Homing

Click **Home** in the toolbar (disabled when not connected) to send `$H` and run the FluidNC homing cycle. The machine moves to its home switches. Make sure the bed is clear before homing.

### Copying and Saving the Console

- **Copy** (in the console header) copies the whole log to the clipboard.
- **Export** saves the whole log as a `.txt` file.
- To copy part of the log, click in it and select text with the mouse. While the log has focus, **Ctrl+A** selects all of its text and **Ctrl+C** copies the selection, instead of acting on the canvas.

This is useful for sharing the output in a bug report.

### Clear Console

Click **Clear** in the console header to wipe the output log.

---

## 15. Background Tasks

All long-running operations appear as **notifications** stacked in the top-right corner of the canvas.

![Notification stack with a running task notification](../docs/resources/22-toast-stack.png)

### Notification Anatomy

| Element              | Description                                               |
| -------------------- | --------------------------------------------------------- |
| **Spinner**          | Shown when progress % is unknown (indeterminate)          |
| **Progress bar + %** | Shown when progress is measurable                         |
| **✓ green**          | Task completed successfully                               |
| **✕ red**            | Task cancelled by user                                    |
| **! red**            | Task failed — error detail shown on a second line         |
| **✕ button**         | Cancel a running task, or dismiss a finished notification |

### Auto-dismiss

| Status    | Behaviour                                                          |
| --------- | ------------------------------------------------------------------ |
| Completed | Auto-dismissed after **8 seconds**                                 |
| Cancelled | Auto-dismissed after **8 seconds**                                 |
| Error     | **Never** auto-dismissed; must be manually dismissed by clicking ✕ |

### Cancellable Tasks

| Task              | Cancel mechanism                                              |
| ----------------- | ------------------------------------------------------------- |
| G-code generation | The Web Worker is stopped (instant); a split job stops there  |
| File upload       | IPC cancel via main process                                   |
| File download     | IPC cancel via main process; the partial file is removed      |
| Wi-Fi connection  | Until the machine's first message arrives; disconnects        |

### Unexpected Errors

If something fails that terraForge was not expecting, an **Unexpected error — see console** notification appears and the full message is written to the console panel with a `[terraForge]` prefix. There is only ever one of these notifications; it shows the most recent error, and the console has them all.

If part of the window fails to draw, that panel alone is replaced by a short message — "The file browser hit an error." — with a **Retry** button. The rest of the window, the job controls included, keeps working.

If the whole window fails, a **terraForge hit an error** screen takes its place:

- **Try again** redraws the app. Your layout is still in memory, so this is the way back to saving it.
- **Reload window** starts afresh, and discards unsaved layout changes.
- **Pause job** and **Abort job** are offered while a machine is connected. The machine does not stop because the window failed.

---

## 16. Layout Management & Page Templates

### Saving a Layout

A **layout** captures all your canvas work: imported SVGs, layer groups, positions, scales, rotations, the active page template, and the queued toolpath reference. Layouts are saved as `.tforge` JSON files.

Press **Ctrl+S** or choose **File → Save Layout**. A save dialog opens. Choose a location and filename.

> **Tip:** Save regularly while designing a complex multi-pen plot.

### Opening a Layout

Press **Ctrl+O** or choose **File → Open Layout**. Select a `.tforge` file. The current canvas is replaced with the saved state.

### Closing a Layout

Choose **File → Close Layout**. If you have imports on the canvas, a confirmation dialog appears before clearing.

### Unsaved Changes

If the layout has changed since it was last saved or opened, closing the window or quitting terraForge asks first: **Close without saving** discards the changes, **Cancel** keeps terraForge open so that you can save. **View → Reload** does not ask.

### Layout File Checks

A layout file is checked when it is opened. A file that is not a terraForge layout, is damaged, or was saved by a newer version of terraForge than the one you are running is refused with a message saying why, and the canvas is left as it was.

### Page Templates

A page template overlays a paper-size boundary on the canvas as a visual guide for print-size artwork. The overlay is non-interactive and renders below your imports. It sits in the origin's corner of the bed, or centred for a centre origin, unless the machine profile sets a [Page Position](#page-position).

**The page menu** lists the page sizes in sections that fold away:

- **Favourites** — click the star (☆) beside any size to add it here; click it again to remove it. Empty, it says how to fill it.
- **Custom** — your own sizes (see below), when you have any.
- **Standard** — the built-in sizes, in the sections below.

Click a heading to fold or unfold it; the menu remembers which are open, and opens on the section holding the current page. From the keyboard: ↑/↓ move, → unfolds (or steps in), ← folds (or steps out), Enter chooses, `*` stars the highlighted size, typing jumps by name, and Escape closes.

**Standard page sizes:**

| Group        | Sizes                                                |
| ------------ | ---------------------------------------------------- |
| ISO A        | A0, A1, A2, A3, A4, A5, A6, A7                       |
| ISO SRA      | SRA0, SRA1, SRA2, SRA3, SRA4                         |
| ISO B        | B3, B4, B5, B6                                       |
| US           | Letter, Legal, Tabloid, Half Letter, Executive, ANSI C |
| Photo & card | 3×5, 4×6, 5×7, 5×8, 8×10 in                          |
| Art paper    | 9×12, 11×14, 12×12, 12×18, 18×24 in                  |
| Postcards    | A6 (EU/UK), 3.5×5, 4×6, 4.25×6, 5×7, 6×9, 6×11 in    |
| Envelopes    | DL, C4, C5, C6, #10                                  |

Available options per template:

- **Landscape** — swap width and height.
- **Margin** — add an inset boundary inside the page outline. The band between the page edge and the margin is shaded, so you can see where G-code will be clipped.

**Page clip:** When a page template is active, G-code output can be clipped to the printable area (page minus margin) instead of the full machine bed.

### Paper and Pen Colours

When a page template is selected, two colour swatches appear beside the margin field:

- **Paper colour** (default white) — the page is filled with this colour on the canvas. Presets are offered for white, cream, kraft, grey and black, or pick any colour.
- **Pen colour** (default black) — SVG paths and single-colour bitmap drawings are previewed in this colour, as they will be plotted. A selected object is shown slightly lighter (or darker, for a light pen) so you can still tell it is selected.

Together they give a more realistic preview of the finished plot. They also affect bitmap rendering:

- Colour separation works out its inks for the paper colour (see [Colour Separation](#colour-separation)).
- A single-colour bitmap drawn with a pen lighter than the paper — a white gel pen on black card, say — is drawn where the image is light rather than where it is dark.

Paths that keep their own SVG colours (with **Show imported SVG colours on canvas** on) and separated bitmap inks keep their colours. With no page template, the canvas uses its usual blue preview colours.

**Custom page sizes:** Click the pencil button at the end of the page controls to open the **Custom Page Sizes** dialog. Your sizes are listed on the left; click **+** (Add new) to create one (a name, and the width and height in millimetres or inches), or pick one of yours to edit or delete it. A newly created size is shown on the canvas straight away, and your sizes are listed in the page menu under **Custom**. The dialog opens on the page the canvas shows if it is one of yours. Sizes are stored portrait; use the toolbar's orientation button to turn the page. Deleting the size the canvas is showing removes the page from the canvas.

---

## 17. Keyboard Shortcuts

| Shortcut               | Action                                         |
| ---------------------- | ---------------------------------------------- |
| `Space` (hold)         | Enter pan mode; drag to pan                    |
| Middle-mouse drag      | Pan canvas                                     |
| Mouse wheel            | Zoom canvas (centred on cursor)                |
| `Ctrl`+`Shift`+`+`     | Zoom in                                        |
| `Ctrl`+`Shift`+`-`     | Zoom out                                       |
| `Ctrl`+`0`             | Fit bed to viewport                            |
| `Ctrl`+`A`             | Select all imports (cycles: all → first → all) |
| `Ctrl`+`Z`             | Undo last canvas change                        |
| `Ctrl`+`Shift`+`Z`     | Redo                                           |
| `Ctrl`+`C`             | Copy selected import                           |
| `Ctrl`+`X`             | Cut selected import                            |
| `Ctrl`+`V`             | Paste                                          |
| `Ctrl`+`I`             | Import SVG                                     |
| `Ctrl`+`O`             | Open layout                                    |
| `Ctrl`+`S`             | Save layout                                    |
| `Delete` / `Backspace` | Delete selected import or toolpath             |
| `Escape`               | Deselect everything                            |

> **Note:** Shortcuts are inactive when the cursor is in a text input. When the console log has focus, **Ctrl+A** and **Ctrl+C** select and copy its text instead.

**In dialogs:** **Enter** confirms and **Escape** cancels. **Tab** moves between the dialog's controls only, and canvas shortcuts don't act on the canvas behind it while a dialog is open.

---

## 18. Troubleshooting

### Connection Issues

**"Connection failed" notification:**

- Check that the FluidNC controller is powered and on the same Wi-Fi network.
- Try using the IP address instead of `fluidnc.local` (mDNS can be unreliable on some networks).
- For USB: check the serial port path; on Windows check Device Manager.

**"No response from _host_" notification:**

- The machine answered over HTTP but has sent nothing over its WebSocket for 20 seconds.
- terraForge keeps retrying; the notification changes to **Connected** if the machine answers. Click **Disconnect** to stop.
- Check whether your FluidNC firmware needs an explicit WebSocket port (`81` for older ESP3D builds).

**Amber pulsing dot after connecting:**

- The HTTP connection succeeded but the WebSocket is not yet active.
- If it stays amber for more than 15 seconds, the WebSocket ping watchdog marks the connection dead.
- Try disconnecting and reconnecting. If the issue persists, check if your FluidNC firmware requires an explicit WebSocket port (`81` for older ESP3D builds).

**Machine goes offline mid-job:**

- terraForge detects the WebSocket drop after 15 seconds of no ping.
- The connection automatically attempts to reconnect with exponential back-off (starts at 3 seconds, doubles each attempt, caps at 60 seconds). Watch the connection indicator — it will cycling to “Connecting…” while retrying.
- If automatic reconnection does not succeed, click **Disconnect**, then **Connect** manually.

---

### SVG Import Issues

**"No paths found in SVG":**

- The SVG contains only `<text>`, `<image>`, `<use>`, or other non-geometric elements.
- Export your file from Inkscape/Illustrator with paths only ("Object to Path" in Inkscape).

**Import appears at wrong scale:**

- Your SVG uses `px`/unitless dimensions. terraForge assumes 96 DPI. If your source app uses a different DPI, add explicit `mm` units to the SVG `width`/`height` attributes.

**Paths are in the wrong position after import:**

- The SVG may use `transform` attributes that aren't being resolved correctly.
- Please report the file as a bug. terraForge resolves `translate`, `scale`, `rotate`, and `matrix` transforms on all ancestor elements.

---

### Bitmap Issues

**The image draws nothing, or is nearly blank:**

- Check the **Tone** section: a low **Contrast** or a large **Smoothing** value can flatten an image. Try **Auto levels** for a faint or low-contrast image.
- With a dark paper colour, a dark pen draws nothing (it cannot be seen on the paper). Choose a lighter pen colour, or a lighter paper.

**Status shows "Failed":**

- The message beneath the status says why. For a plugin, check **Application Configuration → Renderer Plugins** for problems with the plugin itself.

**Status shows "Renderer updated":**

- The renderer has changed since the drawing was made. Click **Re-render** to redraw it with the new version, or leave it to keep the existing drawing.

**Rendering is slow:**

- Fine spacing over a large image produces a great many lines. Increase the spacing, or use **Smoothing** to remove detail the pen cannot draw.

---

### G-code Issues

**G-code generated but machine movement is offset:**

- Check that the **Origin** setting in your machine config matches your actual FluidNC configuration.
- Verify the **bed width/height** settings match the machine's travel.

**Pen not lifting between strokes:**

- Check your **pen type** and **pen up/down commands** in the machine config.
- For solenoids: try swapping up/down with the ⇕ Swap button.

**Very long rapids between strokes:**

- Use **Generate & optimise** to apply nearest-neighbour path reordering, which significantly reduces total rapid travel.

---

### Job Issues

**"Start job" button is greyed out:**

- Ensure the machine is connected.
- Ensure a G-code file is selected (highlighted blue) in the File Browser, or imported via Import G-code.

**Job stops unexpectedly with ALARM:**

- The machine has hit a soft or hard limit.
- Click the **⚠ ALARM — click to unlock** button in the console to send `$X`.
- Jog back to a safe position before re-running.

**File upload fails at start of local job:**

- The SD card may be full or not inserted.
- Check SD card status in the File Browser SDCARD section.

**"Upload stalled" or "Download stalled":**

- No data moved for 60 seconds, so the transfer was given up. The machine may have gone out of Wi-Fi range or be busy.
- Check the connection indicator, then try again. A stalled download leaves no partial file behind.

---

### Console Issues

**Console shows no output after connecting:**

- For Wi-Fi connections, console output arrives via WebSocket. If the WebSocket is still connecting (amber dot), wait a moment.
- Try sending a command (e.g. `?` for status) to prompt a response.

**Commands sent but no response:**

- Ensure the machine is not in **Alarm** state.
- Try clearing the alarm with `$X`, then resend.

---

### Application Errors

**A panel shows "… hit an error." with a Retry button:**

- That panel failed to draw; the rest of the window still works. Click **Retry**.
- If it fails again, save your layout (**Ctrl+S**) and restart terraForge. The message is also in the console panel — include it in a bug report.

**"terraForge hit an error" fills the window:**

- Click **Try again** first: it keeps your layout. Use **Reload window** only if the error returns.
- If a job is running, **Pause job** and **Abort job** on that screen still reach the machine.

---

_For bugs and feature requests, refer to the terraForge project repository._
