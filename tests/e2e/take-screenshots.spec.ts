/**
 * Screenshot capture suite for the terraForge user guide.
 *
 * Run with:
 *   npm run doc:screenshots
 * (from a Claude Code or other shell, unset ELECTRON_RUN_AS_NODE first)
 *
 * All screenshots are saved to docs/resources/ as PNG files, which the user
 * guide links to. The steps run in order and share one app session.
 *
 * No real machine is needed: connections, file listings and status reports
 * are mocked. Steps 25 onwards switch to a servo profile with a puck height
 * and a saved bed mesh, as the default solenoid profile can't show those.
 */
import { test } from "@playwright/test";
import {
  launchApp,
  closeApp,
  fixturePath,
  mockOpenDialog,
  mockIpcInvoke,
  pushRendererEvent,
} from "./helpers";
import type { ElectronApplication, Page } from "playwright";
import * as path from "path";
import * as fs from "fs";

const ROOT = path.resolve(__dirname, "..", "..");
const OUT_DIR = path.join(ROOT, "docs", "resources");

// Ensure output directory exists
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

/** Hide the notification stack (or show it again) so finished toasts don't
 * cover the subject. Clicking them would close an open dialog. The
 * toast-stack shot (22) keeps them. */
async function hideToasts(window: Page, filename: string, hidden: boolean): Promise<void> {
  if (filename.startsWith("22-")) return;
  await window.evaluate((h) => {
    const stack = document.querySelector<HTMLElement>("main > .z-60");
    if (stack) stack.style.visibility = h ? "hidden" : "";
  }, hidden);
}

/** Save a screenshot of the full window. */
async function shot(window: Page, filename: string): Promise<void> {
  await hideToasts(window, filename, true);
  const dest = path.join(OUT_DIR, filename);
  await window.screenshot({ path: dest, animations: "disabled" });
  await hideToasts(window, filename, false);
  console.log(`  ✓ ${filename}`);
}

/** Save a screenshot clipped to a specific element. */
async function shotElement(
  window: Page,
  selector: string,
  filename: string,
  padding = 8,
): Promise<void> {
  await hideToasts(window, filename, true);
  const el = window.locator(selector).first();
  await el.waitFor({ timeout: 5000 });
  const box = await el.boundingBox();
  if (!box) {
    console.warn(
      `  ⚠ bounding box not found for "${selector}" — falling back to full window`,
    );
    await shot(window, filename);
    return;
  }
  const dest = path.join(OUT_DIR, filename);
  await window.screenshot({
    path: dest,
    animations: "disabled",
    clip: {
      x: Math.max(0, box.x - padding),
      y: Math.max(0, box.y - padding),
      width: box.width + padding * 2,
      height: box.height + padding * 2,
    },
  });
  await hideToasts(window, filename, false);
  console.log(`  ✓ ${filename}`);
}

async function ensureSampleSvgImported(
  electronApp: ElectronApplication,
  window: Page,
): Promise<void> {
  const alreadyImported = await window.locator("text=sample").count();
  if (alreadyImported > 0) {
    return;
  }

  await mockOpenDialog(electronApp, fixturePath("sample.svg"));
  await window.locator("button:has-text('Import')").click();
  await window.locator("text=sample").first().waitFor({ timeout: 15_000 });
  await window.waitForTimeout(500);
}

// ─── App setup ───────────────────────────────────────────────────────────────

let electronApp: ElectronApplication;
let window: Page;
let userDataDir: string;

test.beforeAll(async () => {
  ({ electronApp, window, userDataDir } = await launchApp());
  // Use a consistent 1440 × 900 viewport for all screenshots
  await window.setViewportSize({ width: 1440, height: 900 });
  // Brief settle time after resize
  await window.waitForTimeout(300);
});

test.afterAll(async () => {
  if (electronApp) await closeApp(electronApp, userDataDir);
});

// ─── 01: Full application at launch ─────────────────────────────────────────

test("01-full-app — initial launch state", async () => {
  await shot(window, "01-full-app.png");
});

// ─── 02: Settings button in toolbar ─────────────────────────────────────────

test("02-settings-btn — toolbar with settings button highlighted", async () => {
  // Capture just the toolbar (header element)
  await shotElement(window, "header", "02-settings-btn.png", 0);
});

// ─── 03: Machine Config dialog — empty/default state ────────────────────────

test("03-machine-config-empty — config dialog before selecting a config", async () => {
  // Open the settings dialog
  const settingsBtn = window.locator("button[aria-label='Machine and application settings']");
  await settingsBtn.click();

  const dialog = window.locator("div[role='dialog']").first();
  await dialog.waitFor({ timeout: 5000 });
  await dialog
    .locator("button:has-text('Machines')")
    .first()
    .waitFor({ timeout: 5000 });

  // Give dialog a moment to fully render
  await window.waitForTimeout(200);
  await shot(window, "03-machine-config-empty.png");
});

// ─── 04: Machine Config dialog — TerraPen selected ──────────────────────────

test("04-machine-config-completed — default TerraPen config selected", async () => {
  // Ensure the settings dialog is open for this test when run in isolation.
  const dialog = window.locator("div[role='dialog']").first();
  if ((await dialog.count()) === 0) {
    await window.locator("button[aria-label='Machine and application settings']").click();
    await window
      .locator("div[role='dialog']")
      .first()
      .waitFor({ timeout: 5000 });
  }

  // Ensure we're on the Machine Configurations tab.
  await window
    .locator("div[role='dialog'] button:has-text('Machines')")
    .first()
    .click();

  // Click the first machine entry in the sortable sidebar list (name can vary).
  const firstConfigBtn = window
    .locator("div[role='dialog'] .w-52 .group button.flex-1.text-left")
    .first();
  await firstConfigBtn.waitFor({ timeout: 5000 });
  await firstConfigBtn.click();
  await window.waitForTimeout(200);
  await shot(window, "04-machine-config-completed.png");

  // Close the dialog before next test
  const closeBtn = window.locator("button:has-text('Close')").first();
  await closeBtn.click();
  await window.waitForTimeout(200);
});

// ─── 05: Toolbar — Connect button visible ───────────────────────────────────

test("05-toolbar-connect — toolbar showing Connect button", async () => {
  // Select the TerraPen machine so the Connect button is enabled
  const machineSelect = window.locator("select[aria-label='Machine selector']");
  const options = await machineSelect.locator("option").all();
  // Pick the first non-placeholder option (TerraPen)
  for (const opt of options) {
    const val = await opt.getAttribute("value");
    if (val && val !== "") {
      await machineSelect.selectOption(val);
      break;
    }
  }
  await window.waitForTimeout(200);
  await shotElement(window, "header", "05-toolbar-connect.png", 0);
});

// ─── 06: Canvas after SVG import ────────────────────────────────────────────

test("06-canvas-after-import — canvas showing imported SVG on bed grid", async () => {
  const svgPath = fixturePath("sample.svg");
  await mockOpenDialog(electronApp, svgPath);
  await window.locator("button:has-text('Import')").click();

  // Wait for the import to appear in the Properties panel
  await window.locator("text=sample").first().waitFor({ timeout: 15_000 });
  await window.waitForTimeout(500);

  await shot(window, "06-canvas-after-import.png");
});

// ─── 07: Canvas with import selected ────────────────────────────────────────

test("07-canvas-selected — import selected, bounding box visible", async () => {
  // Click the 'sample' entry in the Properties panel to select it
  await window.locator("text=sample").first().click();
  await window.waitForTimeout(300);
  await shot(window, "07-canvas-selected.png");
});

// ─── 08: Canvas overlay controls ────────────────────────────────────────────

test("08-canvas-overlay — canvas overlay zoom controls", async () => {
  // The canvas overlay controls (zoom in/out, fit button) are in the canvas area.
  // Capture the centre main area which contains both canvas and overlays.
  await shotElement(window, "main", "08-canvas-overlay.png", 0);
});

// ─── 09: Object dragging (best-effort: selected near canvas edge) ────────────

test("09-canvas-dragging — selected object near bed edge (static)", async () => {
  // Show a selected object — similar to 07, just re-use the selected state.
  // Full drag interaction would require pointer capture; a static selected shot suffices.
  await shot(window, "09-canvas-dragging.png");
});

// ─── 10: Scale handles ───────────────────────────────────────────────────────

test("10-canvas-scale-handles — selected object with scale handles", async () => {
  // Same selected state as 07 — bounding box corners are the scale handles.
  await shot(window, "10-canvas-scale-handles.png");
});

// ─── 11: Properties panel — expanded import with path list ──────────────────

test("11-properties-expanded — properties panel showing expanded import", async () => {
  // Import the SVG if it wasn't already imported by an earlier test in the suite
  const alreadyImported = await window.locator("text=sample").count();
  if (alreadyImported === 0) {
    const svgPath = fixturePath("sample.svg");
    await mockOpenDialog(electronApp, svgPath);
    await window.locator("button:has-text('Import')").click();
    await window.locator("text=sample").first().waitFor({ timeout: 15_000 });
    await window.waitForTimeout(500);
  }

  // Collapse if already expanded (in case a previous run left it open)
  const collapseBtn = window
    .locator("button[aria-label='Collapse paths']")
    .first();
  if (await collapseBtn.isVisible()) {
    await collapseBtn.click();
    await window.waitForTimeout(200);
  }

  // Click the expand toggle to show the path list
  const expandBtn = window.locator("button[aria-label='Expand paths']").first();
  await expandBtn.click();
  await window.waitForTimeout(300);
  // Capture just the right-panel aside
  await shotElement(
    window,
    "aside:last-of-type",
    "11-properties-expanded.png",
    0,
  );
});

// ─── 12: Properties panel — numeric fields for selected import ───────────────

test("12-properties-numeric — properties panel with X/Y/W/H fields visible", async () => {
  // Ensure the SVG is imported
  const alreadyImported = await window.locator("text=sample").count();
  if (alreadyImported === 0) {
    const svgPath = fixturePath("sample.svg");
    await mockOpenDialog(electronApp, svgPath);
    await window.locator("button:has-text('Import')").click();
    await window.locator("text=sample").first().waitFor({ timeout: 15_000 });
    await window.waitForTimeout(500);
  }

  // Collapse the path list if expanded (we want just the import row + numeric fields)
  const collapseBtn = window
    .locator("button[aria-label='Collapse paths']")
    .first();
  if (await collapseBtn.isVisible()) {
    await collapseBtn.click();
    await window.waitForTimeout(200);
  }

  // Click the import row to select it and reveal the numeric fields
  await window.locator("text=sample").first().click();
  await window.waitForTimeout(300);

  await shotElement(
    window,
    "aside:last-of-type",
    "12-properties-numeric.png",
    0,
  );
});

// ─── 13: Properties panel — layer groups ─────────────────────────────────────

test("13-layer-groups — properties panel with layer groups section", async () => {
  // Remove any existing layer groups from previous runs
  while (
    (await window
      .locator('button[title="Delete group (layers become ungrouped)"]')
      .count()) > 0
  ) {
    await window
      .locator('button[title="Delete group (layers become ungrouped)"]')
      .first()
      .click();
    await window.waitForTimeout(150);
  }

  // Ensure we have at least 3 imports (one drag handle per import)
  let importCount = await window
    .locator('span[title="Drag to a group"]')
    .count();
  while (importCount < 3) {
    await mockOpenDialog(electronApp, fixturePath("sample.svg"));
    await window.locator("button:has-text('Import')").click();
    await window
      .locator('span[title="Drag to a group"]')
      .nth(importCount)
      .waitFor({ timeout: 15_000 });
    await window.waitForTimeout(400);
    importCount++;
  }

  // Deselect anything, collapse any expanded path lists
  await window.keyboard.press("Escape");
  await window.waitForTimeout(200);
  const collapseBtn = window
    .locator("button[aria-label='Collapse paths']")
    .first();
  if (await collapseBtn.isVisible()) {
    await collapseBtn.click();
    await window.waitForTimeout(200);
  }

  // Scroll to top so the "Add layer group" (+) button is accessible
  const rightAside = window.locator("aside:last-of-type");
  await rightAside.evaluate((el) => (el.scrollTop = 0));
  await window.waitForTimeout(200);

  // Create 2 layer groups
  const addGroupBtn = window.locator('button[title="Add layer group"]');
  await addGroupBtn.click();
  await window.waitForTimeout(200);
  await addGroupBtn.click();
  await window.waitForTimeout(200);

  // Assign first two imports to the groups using dispatched DragEvents.
  // querySelectorAll returns a static NodeList so indices are safe across both
  // assigns, which both happen before React flushes the re-render.
  await window.evaluate(() => {
    const handles = document.querySelectorAll('span[title="Drag to a group"]');

    const assignToGroup = (handleEl: Element, groupNameText: string) => {
      const dt = new DataTransfer();
      // dragstart causes React to setData(importId) on our DataTransfer
      handleEl.dispatchEvent(
        new DragEvent("dragstart", {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
        }),
      );
      // Find the group header span by name + title attribute
      const targetSpan = Array.from(
        document.querySelectorAll<HTMLSpanElement>(
          'span[title="Double-click to rename"]',
        ),
      ).find((s) => s.textContent?.trim() === groupNameText);
      if (!targetSpan) return;
      // dragover + drop bubble up to the parent div with onDrop
      targetSpan.dispatchEvent(
        new DragEvent("dragover", {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
        }),
      );
      targetSpan.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
        }),
      );
      handleEl.dispatchEvent(
        new DragEvent("dragend", { bubbles: true, cancelable: true }),
      );
    };

    if (handles[0]) assignToGroup(handles[0], "Group 1");
    if (handles[1]) assignToGroup(handles[1], "Group 2");
  });
  await window.waitForTimeout(500);

  // Scroll to bottom to show the full groups section
  await rightAside.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await window.waitForTimeout(200);
  await shotElement(window, "aside:last-of-type", "13-layer-groups.png", 0);

  // Reset scroll for later tests
  await rightAside.evaluate((el) => (el.scrollTop = 0));
});

// ─── 14a: G-code Options dialog — Paths section ────────────────────────────

test("14a-gcode-paths — G-code options dialog with Paths section open", async () => {
  // Ensure at least one SVG is imported so the Generate G-code button is enabled
  const alreadyImported = await window.locator("text=sample").count();
  if (alreadyImported === 0) {
    const svgPath = fixturePath("sample.svg");
    await mockOpenDialog(electronApp, svgPath);
    await window.locator("button:has-text('Import')").click();
    await window.locator("text=sample").first().waitFor({ timeout: 15_000 });
    await window.waitForTimeout(500);
  }

  const btn = window.locator("button:has-text('Generate G-code')");
  await btn.click();
  await window
    .locator("h2:has-text('Generate G-code')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
  // Close the Output section (open by default) so only Paths is expanded
  const outputBtnA = window.locator("button", { hasText: /^Output$/i }).first();
  await outputBtnA.click();
  await window.waitForTimeout(150);
  // Open the Paths section (collapsed by default)
  const pathsBtn = window.locator("button", { hasText: /^Paths$/i }).first();
  await pathsBtn.click();
  await window.waitForTimeout(200);
  await shot(window, "14a-gcode-paths.png");
  // Close dialog
  await window.locator("button:has-text('Cancel')").click();
  await window.waitForTimeout(200);
});

// ─── 14b: G-code Options dialog — Options section ───────────────────────────

test("14b-gcode-options-section — G-code options dialog with Options section open", async () => {
  const btn = window.locator("button:has-text('Generate G-code')");
  await btn.click();
  await window
    .locator("h2:has-text('Generate G-code')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
  // Close the Output section (open by default) so only Options is expanded
  const outputBtnB = window.locator("button", { hasText: /^Output$/i }).first();
  await outputBtnB.click();
  await window.waitForTimeout(150);
  // Open the Options section (collapsed by default)
  const optionsBtn = window
    .locator("button", { hasText: /^Options$/i })
    .first();
  await optionsBtn.click();
  await window.waitForTimeout(200);
  await shot(window, "14b-gcode-options-section.png");
  // Close dialog
  await window.locator("button:has-text('Cancel')").click();
  await window.waitForTimeout(200);
});

// ─── 14c: G-code Options dialog — Output section (default) ──────────────────

test("14c-gcode-output — G-code options dialog with Output section open (default)", async () => {
  const btn = window.locator("button:has-text('Generate G-code')");
  await btn.click();
  await window
    .locator("h2:has-text('Generate G-code')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(300);
  // Output section is open by default
  await shot(window, "14c-gcode-output.png");
  // Close dialog
  await window.locator("button:has-text('Cancel')").click();
  await window.waitForTimeout(200);
});

// ─── 14d: G-code Options dialog — Ink/Brush Service section ────────────────

test("14d-gcode-ink-service — G-code options dialog with Ink/Brush Service section open", async () => {
  await ensureSampleSvgImported(electronApp, window);

  const btn = window.locator("button:has-text('Generate G-code')");
  await btn.click();
  await window
    .locator("h2:has-text('Generate G-code')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
  const inkServiceBtn = window.getByRole("tab", { name: /^Paint\/Ink$/i });
  await inkServiceBtn.click();
  await window.waitForTimeout(200);
  await shot(window, "14d-gcode-ink-service.png");
  // Close dialog
  await window.locator("button:has-text('Cancel')").click();
  await window.waitForTimeout(200);
});

// ─── 15: File Browser panel ──────────────────────────────────────────────────

test("15-file-browser — file browser panel with both sections", async () => {
  // Mock IPC so connecting and listing files succeeds without real hardware
  await mockIpcInvoke(electronApp, "fluidnc:connectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:disconnectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:listSDFiles", [
    {
      name: "portrait.gcode",
      path: "/portrait.gcode",
      size: 12480,
      isDirectory: false,
    },
    {
      name: "landscape.gcode",
      path: "/landscape.gcode",
      size: 8920,
      isDirectory: false,
    },
    {
      name: "monogram.gcode",
      path: "/monogram.gcode",
      size: 5230,
      isDirectory: false,
    },
    { name: "jobs", path: "/jobs", size: 0, isDirectory: true },
  ]);
  await mockIpcInvoke(electronApp, "fluidnc:listFiles", [
    {
      name: "config.yaml",
      path: "/config.yaml",
      size: 2048,
      isDirectory: false,
    },
    { name: "wifi.yaml", path: "/wifi.yaml", size: 512, isDirectory: false },
  ]);

  // Connect so the file browser loads its listings
  await window.locator("button:has-text('Connect')").click();
  await window
    .locator("button:has-text('Disconnect')")
    .waitFor({ timeout: 10_000 });
  await window
    .locator("text=portrait.gcode")
    .first()
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(300);

  // Expand the internal pane so both sections show content
  await window.locator("span.uppercase:has-text('internal')").first().click();
  await window.locator("text=config.yaml").first().waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);

  await shotElement(window, "aside:first-of-type", "15-file-browser.png", 0);
  // Leave connected for test 16
});

// ─── 16: File row action buttons ─────────────────────────────────────────────

test("16-file-row-buttons — file browser showing file row with action buttons", async () => {
  // Still connected from test 15 — hover a gcode file to reveal its action buttons
  const fileRow = window.locator("[data-testid='file-row-portrait.gcode']");
  await fileRow.hover();
  await window.waitForTimeout(200);
  await shotElement(
    window,
    "aside:first-of-type",
    "16-file-row-buttons.png",
    0,
  );

  // Disconnect to restore offline state for subsequent tests
  await window.locator("button:has-text('Disconnect')").click();
  await window
    .locator("button:has-text('Connect')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
});

// ─── 17: Job panel — selected file, Start button ─────────────────────────────

test("17-job-panel — job panel with connected machine and file selected", async () => {
  // Connect with mocked IPC (reuse mocks from tests 15/16; reconnect if needed)
  const isConnected =
    (await window.locator("button:has-text('Disconnect')").count()) > 0;
  if (!isConnected) {
    await mockIpcInvoke(electronApp, "fluidnc:connectWebSocket", undefined);
    await mockIpcInvoke(electronApp, "fluidnc:disconnectWebSocket", undefined);
    await mockIpcInvoke(electronApp, "fluidnc:listSDFiles", [
      {
        name: "portrait.gcode",
        path: "/portrait.gcode",
        size: 12480,
        isDirectory: false,
      },
    ]);
    await mockIpcInvoke(electronApp, "fluidnc:listFiles", []);
    await window.locator("button:has-text('Connect')").click();
    await window
      .locator("button:has-text('Disconnect')")
      .waitFor({ timeout: 10_000 });
    await window
      .locator("text=portrait.gcode")
      .first()
      .waitFor({ timeout: 5_000 });
    await window.waitForTimeout(300);
  }

  // Push an Idle status so the machine is fully ready
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 0 },
    wpos: { x: 0, y: 0, z: 0 },
  });
  await window.waitForTimeout(200);

  // Select portrait.gcode as the job file by clicking its row
  await window.locator("text=portrait.gcode").first().click();
  await window.waitForTimeout(200);

  await shotElement(window, ".h-40", "17-job-panel.png", 0);
});

// ─── 18: Job panel during running job ──────────────────────────────────

test("18-job-running — job panel showing running job with progress bar", async () => {
  // Push a Run status with line progress to trigger the running UI
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Run|MPos:42.150,31.800,0.000|WPos:42.150,31.800,0.000|Ln:342,1024>",
    state: "Run",
    mpos: { x: 42.15, y: 31.8, z: 0 },
    wpos: { x: 42.15, y: 31.8, z: 0 },
    lineNum: 342,
    lineTotal: 1024,
  });
  await window.waitForTimeout(300);

  await shotElement(window, ".h-40", "18-job-running.png", 0);

  // Restore idle state and disconnect for subsequent tests
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 0 },
    wpos: { x: 0, y: 0, z: 0 },
  });
  await window.waitForTimeout(200);
  await window.locator("button:has-text('Disconnect')").click();
  await window
    .locator("button:has-text('Connect')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
});

// ─── 19: Floating jog panel ───────────────────────────────────────────────────

test("19-jog-panel — floating jog panel", async () => {
  // The jog panel is shown by default (showJog = true on App mount).
  // It is a fixed z-30 panel. Try to capture it.
  // The panel has a drag handle (h-2.5 bar) then p-4 content.
  const jogPanel = window.locator(".fixed.z-30.bg-panel").first();
  const exists = await jogPanel.count();
  if (exists > 0) {
    await shotElement(window, ".fixed.z-30.bg-panel", "19-jog-panel.png", 8);
  } else {
    // Fall back to full window if panel selector doesn't match
    await shot(window, "19-jog-panel.png");
  }
});

// ─── 20: Console panel with output ────────────────────────────────────────────

test("20-console-panel — console panel showing output and input", async () => {
  // Ensure the machine is connected so the input field and Restart FW button are active
  const isConnected =
    (await window.locator("button:has-text('Disconnect')").count()) > 0;
  if (!isConnected) {
    await mockIpcInvoke(electronApp, "fluidnc:connectWebSocket", undefined);
    await mockIpcInvoke(electronApp, "fluidnc:disconnectWebSocket", undefined);
    await mockIpcInvoke(electronApp, "fluidnc:listSDFiles", []);
    await mockIpcInvoke(electronApp, "fluidnc:listFiles", []);
    await window.locator("button:has-text('Connect')").click();
    await window
      .locator("button:has-text('Disconnect')")
      .waitFor({ timeout: 10_000 });
    await window.waitForTimeout(300);
  }

  // Push an Idle status so the machine state badge is shown
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000|FS:0,0>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 0 },
    wpos: { x: 0, y: 0, z: 0 },
  });
  await window.waitForTimeout(100);

  // Inject realistic console lines that appear during a normal connection
  const lines = [
    "[terraForge] Connecting to fluidnc.local:80…",
    "Grbl 3.7.8 [FluidNC v3.7.8 (lax:wifi) '$' for help]",
    "[MSG:INFO: Connecting to STA SSID:Worknet]",
    "[MSG:INFO: Connected - IP is 192.168.1.42]",
    "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000|FS:0,0>",
    "> ?",
    "ok",
    "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000|FS:0,0>",
    "> $H",
    "ok",
    "[MSG:INFO: Homing]",
    "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000|FS:0,0>",
  ];
  for (const line of lines) {
    await pushRendererEvent(electronApp, "fluidnc:console", line);
  }
  await window.waitForTimeout(200);

  await shotElement(window, "main + div", "20-console-panel.png", 0);
  // Leave connected for test 21
});

// ─── 21: Console panel — alarm state ─────────────────────────────────────────

test("21-console-alarm — console panel alarm state (pulsing red button)", async () => {
  // Push some alarm console messages
  await pushRendererEvent(electronApp, "fluidnc:console", "ALARM:1");
  await pushRendererEvent(
    electronApp,
    "fluidnc:console",
    "[MSG:Reset to continue]",
  );
  await window.waitForTimeout(100);

  // Push Alarm status — triggers the pulsing red '⚠ ALARM — click to unlock' button
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Alarm:1|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000>",
    state: "Alarm",
    mpos: { x: 0, y: 0, z: 0 },
    wpos: { x: 0, y: 0, z: 0 },
  });
  await window.waitForTimeout(300);

  await shotElement(window, "main + div", "21-console-alarm.png", 0);

  // Restore idle state and disconnect for subsequent tests
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,0.000|WPos:0.000,0.000,0.000>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 0 },
    wpos: { x: 0, y: 0, z: 0 },
  });
  await window.waitForTimeout(200);
  await window.locator("button:has-text('Disconnect')").click();
  await window
    .locator("button:has-text('Connect')")
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
});

// ─── 22: Toast stack during G-code generation ─────────────────────────────────

test("22-toast-stack — toast notification during G-code generation", async () => {
  await ensureSampleSvgImported(electronApp, window);

  // Click Generate G-code to open the options dialog
  const genBtn = window.locator("button:has-text('Generate G-code')");
  await genBtn.click();
  await window
    .locator("h2:has-text('Generate G-code')")
    .waitFor({ timeout: 5_000 });

  // Click Generate (no save / upload needed — just trigger the worker)
  // Uncheck "Upload to SD card" first so the task completes without an SD-upload IPC call
  const uploadCheckbox = window.locator(
    "label:has-text('Upload to SD card') input[type='checkbox']",
  );
  if (await uploadCheckbox.isChecked()) {
    await uploadCheckbox.uncheck();
  }

  // Ensure "Save to computer" is checked so neitherOutput stays false and the
  // Generate button remains enabled. Mock the save dialog to return "" (cancel)
  // so no native dialog appears and no file write is triggered.
  const saveCheckbox = window.locator(
    "label:has-text('Save to computer') input[type='checkbox']",
  );
  if (!(await saveCheckbox.isChecked())) {
    await saveCheckbox.check();
  }
  await mockIpcInvoke(electronApp, "fs:saveGcodeDialog", "");

  const dialogGenerateBtn = window
    .locator("button")
    .filter({ hasText: /^Generate$/ });
  await dialogGenerateBtn.click();

  // Capture as quickly as possible after generation starts — the toast is in the canvas area
  // Wait a very short time for the worker to start and emit its first progress update
  await window.waitForTimeout(150);
  await shot(window, "22-toast-stack.png");

  // Wait for generation to finish so subsequent tests start clean
  await genBtn.waitFor({ state: "visible" });
  await window
    .locator("button:has-text('Generate G-code')")
    .waitFor({ timeout: 30_000 });
});

// ─── 23: Properties panel — pass settings flyout ────────────────────────────

test("23-pass-settings-flyout — by-colour row pass settings flyout", async () => {
  // Ensure at least one SVG import exists
  const alreadyImported = await window.locator("text=sample").count();
  if (alreadyImported === 0) {
    const svgPath = fixturePath("sample.svg");
    await mockOpenDialog(electronApp, svgPath);
    await window.locator("button:has-text('Import')").click();
    await window.locator("text=sample").first().waitFor({ timeout: 15_000 });
    await window.waitForTimeout(500);
  }

  // Expand paths and switch to By Colour grouping
  const expandBtn = window.locator("button[aria-label='Expand paths']").first();
  await expandBtn.click();
  await window.waitForTimeout(200);
  await window.locator("button:has-text('By Colour')").first().click();
  await window.waitForTimeout(200);

  // Open the colour group pass settings flyout
  await window
    .locator("button[aria-label='Open colour pass settings']")
    .first()
    .click();
  await window.waitForTimeout(200);

  await shotElement(
    window,
    "aside:last-of-type",
    "23-pass-settings-flyout.png",
    0,
  );
});

// ─── 24: Settings dialog — application pass option ──────────────────────────

test("24-app-config-pass-setting — application configuration pass override option", async () => {
  // Open settings dialog
  await window.locator("button[aria-label='Machine and application settings']").click();
  await window
    .locator("div[role='dialog']")
    .first()
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);

  // Switch to Application Configuration tab
  await window
    .locator("button:has-text('Application')")
    .first()
    .click();
  await window
    .locator("text=Enable per-path pass overrides in the Properties panel")
    .first()
    .waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);

  await shot(window, "24-app-config-pass-setting.png");

  // Close dialog
  await window.locator("button:has-text('Close')").first().click();
  await window.waitForTimeout(200);
});

// ─── 25+: Features that need a Z-axis pen, a puck and a bed mesh ─────────────
//
// The default TerraPen profile uses a solenoid, so Zero Z, the puck and bed
// mesh compensation are unavailable on it. These shots swap in a servo
// profile with a puck height and a saved mesh, and a connected (mocked)
// machine with an SD card.

const SERVO_CONFIG = {
  id: "screenshot-servo",
  name: "TerraPen",
  connection: { type: "wifi" as const, host: "fluidnc.local", port: 80 },
  bedWidth: 400,
  bedHeight: 300,
  origin: "bottom-left" as const,
  penType: "servo" as const,
  penUpCommand: "G0Z5",
  penDownCommand: "G0Z0",
  penDownDelayMs: 0,
  penUpDelayMs: 0,
  feedrate: 3000,
  jogSpeed: 6000,
  puckHeightMM: 3,
  bedMeshEnabled: true,
  bedMesh: {
    version: 1 as const,
    name: "Cork board",
    xPoints: 4,
    yPoints: 3,
    xMinMM: 0,
    yMinMM: 0,
    widthMM: 400,
    heightMM: 300,
    createdAt: "2026-11-20T10:00:00.000Z",
    points: [0, 0.12, 0.2, 0.08, -0.05, 0.1, 0.25, 0.15, -0.1, 0.02, 0.18, 0.3].map((z, i) => ({
      x: (i % 4) * (400 / 3),
      y: Math.floor(i / 4) * 150,
      z,
    })),
  },
};

/** A plottable spiral, so the toolpath preview has something to show. */
function spiralGcode(): string {
  const lines = [
    "; terraForge G-code",
    "; Machine: TerraPen",
    "; Bed: 400mm × 300mm (Bottom-left origin)",
    "; Optimisation: enabled",
    "G21",
    "G90",
    "G0Z5",
    "G0 X200.000 Y150.000",
    "G0Z0",
  ];
  for (let i = 1; i <= 720; i++) {
    const a = (i / 720) * Math.PI * 24;
    const r = (i / 720) * 110;
    lines.push(`G1 X${(200 + r * Math.cos(a)).toFixed(3)} Y${(150 + r * Math.sin(a)).toFixed(3)} F3000`);
  }
  lines.push("G0Z5", "G0 X0 Y0");
  return lines.join("\n") + "\n";
}

const SD_FILES = [
  { name: "jobs", path: "/jobs", size: 0, isDirectory: true },
  { name: "spiral.gcode", path: "/spiral.gcode", size: 24_310, isDirectory: false },
  { name: "portrait.gcode", path: "/portrait.gcode", size: 12_480, isDirectory: false },
];

/** The app drops a connection that sends nothing; mocked machines must ping. */
async function keepAlive(): Promise<void> {
  await pushRendererEvent(electronApp, "fluidnc:ping", undefined);
  await pushIdle();
}

async function pushIdle(): Promise<void> {
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,5.000|WPos:0.000,0.000,5.000|FS:0,0>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 5 },
    wpos: { x: 0, y: 0, z: 5 },
  });
}

async function openSettings(): Promise<void> {
  await window.locator("button[aria-label='Machine and application settings']").click();
  await window.locator("div[role='dialog']").first().waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
}

async function closeSettings(): Promise<void> {
  await window.locator("div[role='dialog'] button:has-text('Close')").first().click();
  await window.waitForTimeout(200);
}

test("25-scheduled-dialog — connect a servo machine and schedule a job", async () => {
  await mockIpcInvoke(electronApp, "config:getMachineConfigs", [SERVO_CONFIG]);
  await mockIpcInvoke(electronApp, "fluidnc:connectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:disconnectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:sendCommand", "ok");
  await mockIpcInvoke(electronApp, "fluidnc:listSDFiles", SD_FILES);
  await mockIpcInvoke(electronApp, "fluidnc:listFiles", []);
  await mockIpcInvoke(electronApp, "fluidnc:fetchFileText", spiralGcode());
  await mockIpcInvoke(electronApp, "fluidnc:createSdFolder", undefined);

  await window.reload();
  await window.waitForLoadState("domcontentloaded");
  await window.setViewportSize({ width: 1440, height: 900 });
  const selector = window.locator("select[aria-label='Machine selector']").first();
  await selector.waitFor({ timeout: 15_000 });
  await selector.selectOption({ label: SERVO_CONFIG.name });
  await window.locator("button:has-text('Connect')").click();
  await pushRendererEvent(electronApp, "fluidnc:ping", undefined);
  await window.locator("button:has-text('Disconnect')").waitFor({ timeout: 10_000 });
  await pushIdle();
  await window.locator("[data-testid='file-row-spiral.gcode']").waitFor({ timeout: 10_000 });
  await window.locator("[data-testid='file-row-spiral.gcode']").click();
  await window.waitForTimeout(200);

  await window.getByRole("button", { name: "Schedule job" }).click();
  const dialog = window.getByRole("dialog", { name: "Schedule Job" });
  await dialog.waitFor({ timeout: 5_000 });
  await dialog.getByRole("radio").nth(1).check();
  await dialog.getByLabel("Hours").fill("1");
  await dialog.getByLabel("Minutes").fill("30");
  await window.waitForTimeout(300);
  await shotElement(window, "div[role='dialog'][aria-labelledby='schedule-job-title'] > div", "25-schedule-dialog.png", 16);
});

test("26-scheduled-job — job panel while a job waits to start", async () => {
  await keepAlive();
  const dialog = window.getByRole("dialog", { name: "Schedule Job" });
  await dialog.getByRole("button", { name: "Schedule" }).click();
  const panel = window.getByRole("status", { name: "Scheduled job" });
  await panel.waitFor({ timeout: 5_000 });
  await window.waitForTimeout(1_200);
  await shotElement(window, ".h-40", "26-scheduled-job.png", 0);
  await panel.getByRole("button", { name: "Cancel schedule" }).click();
  await panel.waitFor({ state: "detached", timeout: 5_000 });
});

test("27-toolpath-properties — toolpath preview with width and hairline controls", async () => {
  await keepAlive();
  // Selecting the job file in step 25 already loaded its preview.
  if ((await window.locator("button[aria-label='Preview G-code text']").count()) === 0) {
    await window.locator("[data-testid='file-row-spiral.gcode']").hover();
    await window
      .locator("[data-testid='file-row-spiral.gcode'] button[aria-label='Preview toolpath']")
      .click();
  }
  await window.locator("button[aria-label='Preview G-code text']").waitFor({ timeout: 10_000 });
  await window.waitForTimeout(500);
  // Clear the canvas: close the jog panel and dismiss notifications.
  const closeJog = window.locator("button[aria-label='Close jog controls']");
  if (await closeJog.count()) await closeJog.first().click();
  while ((await window.locator("button[aria-label='Dismiss']").count()) > 0) {
    await window.locator("button[aria-label='Dismiss']").first().click();
    await window.waitForTimeout(100);
  }
  const expand = window.locator("button[aria-label='Expand toolpath details']");
  if (await expand.count()) await expand.first().click();
  await window.waitForTimeout(300);
  await shot(window, "27-toolpath-properties.png");
});

test("28-gcode-text-preview — read-only G-code text view", async () => {
  await keepAlive();
  await window.locator("button[aria-label='Preview G-code text']").click();
  await window.locator("[aria-labelledby='gcode-preview-title']").waitFor({ timeout: 5_000 });
  await window.waitForTimeout(500);
  await shot(window, "28-gcode-text-preview.png");
  await window.keyboard.press("Escape");
  await window.waitForTimeout(200);
});

test("29-sd-new-folder — New folder dialog in the file browser", async () => {
  await keepAlive();
  await window.getByRole("button", { name: "New folder" }).click();
  const dialog = window.locator("div[role='dialog'][aria-labelledby='new-folder-dialog-title']");
  await dialog.waitFor({ timeout: 5_000 });
  await dialog.getByRole("textbox", { name: "Folder name" }).fill("plots");
  await window.waitForTimeout(200);
  await shotElement(window, "div[role='dialog'][aria-labelledby='new-folder-dialog-title'] > div", "29-sd-new-folder.png", 16);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await window.waitForTimeout(200);
});

test("30-console-history — console scrolled up, with Jump to latest", async () => {
  await keepAlive();
  for (let i = 0; i < 60; i++) {
    await pushRendererEvent(
      electronApp,
      "fluidnc:console",
      `<Idle|MPos:${(i * 1.5).toFixed(3)},${(i * 0.75).toFixed(3)},5.000|FS:0,0>`,
    );
  }
  await window.waitForTimeout(200);
  const log = window.locator("[aria-label='Console output']");
  await log.evaluate((el) => {
    el.scrollTop = el.scrollHeight / 2;
    el.dispatchEvent(new Event("scroll"));
  });
  await window.waitForTimeout(300);
  await shotElement(window, "main + div", "30-console-history.png", 0);
  const jump = window.getByRole("button", { name: /Jump to latest/ });
  if (await jump.count()) await jump.click();
});

test("31-ruler-units — right-click a ruler to switch units", async () => {
  await keepAlive();
  const main = await window.locator("main").first().boundingBox();
  if (!main) throw new Error("no canvas");
  await window.mouse.click(main.x + main.width * 0.45, main.y + main.height - 9, { button: "right" });
  const menu = window.locator("[role='menu'][aria-label='Ruler units']");
  await menu.waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
  const box = await menu.boundingBox();
  if (!box) throw new Error("no menu");
  await window.screenshot({
    path: path.join(OUT_DIR, "31-ruler-units.png"),
    animations: "disabled",
    clip: { x: box.x - 240, y: box.y - 120, width: box.width + 480, height: main.y + main.height - box.y + 125 },
  });
  console.log("  ✓ 31-ruler-units.png");
  await window.keyboard.press("Escape");
  await window.mouse.click(main.x + 20, main.y + 20);
  await window.waitForTimeout(200);
});

test("32-zero-z-puck — Zero Z menu for a machine with a puck height", async () => {
  await keepAlive();
  const jogPanel = window.locator(".fixed.z-30.bg-panel").first();
  if ((await jogPanel.count()) === 0) {
    await window.locator("button:has-text('Jog')").click();
    await jogPanel.waitFor({ timeout: 5_000 });
  }
  await window.getByRole("button", { name: "Zero Z options" }).click();
  await window.locator("[role='menu'][aria-label='Zero Z mode']").waitFor({ timeout: 5_000 });
  await window.waitForTimeout(200);
  await shotElement(window, ".fixed.z-30.bg-panel", "32-zero-z-puck.png", 8);
  await window.keyboard.press("Escape");
  await window.waitForTimeout(200);
});

test("33-bed-mesh-section — Bed Mesh Compensation in the machine profile", async () => {
  await keepAlive();
  await openSettings();
  await window.locator("div[role='dialog'] button:has-text('Machines')").first().click();
  await window
    .locator("div[role='dialog'] .w-52 .group button.flex-1.text-left")
    .first()
    .click();
  await window.waitForTimeout(200);
  const configure = window.getByRole("button", { name: /Configure Mesh/ });
  await configure.scrollIntoViewIfNeeded();
  await configure.click();
  await window.locator("#bed-mesh-controls").waitFor({ timeout: 5_000 });
  await window.locator("#bed-mesh-controls").scrollIntoViewIfNeeded();
  await window.waitForTimeout(300);
  await shot(window, "33-bed-mesh-section.png");
});

// The wizard waits for the machine after every move, so these steps run it
// against a small simulated FluidNC in the main process: it tracks the
// machine position and work offset, answers "?", $H, G10, G0/G1, G53 and
// jogs, and reports Run then Idle after each move, as the real one does.

/** The pen-touch height (machine Z) at each probe point, in probing order. */
const PROBE_Z = [-20, -19.88, -19.8, -19.92, -20.05, -19.9, -19.75, -19.85, -20.1, -19.98, -19.82, -19.7];

async function installMachineSimulator(): Promise<void> {
  await electronApp.evaluate(({ ipcMain, BrowserWindow }) => {
    type Xyz = { x: number; y: number; z: number };
    const sim = {
      mpos: { x: 150, y: 100, z: 0 } as Xyz,
      wco: { x: 0, y: 0, z: 0 } as Xyz,
    };
    const send = (ch: string, payload: unknown) =>
      BrowserWindow.getAllWindows()[0]?.webContents.send(ch, payload);
    const f = (n: number) => n.toFixed(3);
    const push = (state: string) => {
      const { mpos, wco } = sim;
      const wpos = { x: mpos.x - wco.x, y: mpos.y - wco.y, z: mpos.z - wco.z };
      send("fluidnc:ping", undefined);
      send("fluidnc:status", {
        raw: `<${state}|MPos:${f(mpos.x)},${f(mpos.y)},${f(mpos.z)}|FS:0,0|WCO:${f(wco.x)},${f(wco.y)},${f(wco.z)}>`,
        state,
        mpos: { ...mpos },
        wpos,
      });
    };
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const moveTo = (target: Xyz) => {
      setTimeout(() => {
        sim.mpos = target;
        push("Run");
      }, 60);
      setTimeout(() => push("Idle"), 260);
    };
    const word = (cmd: string, axis: string) => {
      const m = cmd.match(new RegExp(`${axis}\\s*(-?[\\d.]+)`, "i"));
      return m ? Number(m[1]) : undefined;
    };
    (globalThis as unknown as { __sim: unknown }).__sim = {
      jogZTo: (z: number) => {
        sim.mpos = { ...sim.mpos, z };
        push("Idle");
      },
    };
    ipcMain.removeHandler("fluidnc:sendCommand");
    ipcMain.handle("fluidnc:sendCommand", async (_e, raw: string) => {
      const cmd = String(raw).trim();
      if (cmd === "?") {
        push("Idle");
      } else if (cmd === "$H") {
        push("Home");
        await sleep(300);
        sim.mpos = { x: 0, y: 0, z: 0 };
        push("Idle");
        send("fluidnc:console", "[MSG:Homed:XYZ]");
      } else if (/^G10 L20 P1/i.test(cmd)) {
        const { mpos, wco } = sim;
        sim.wco = {
          x: word(cmd, "X") !== undefined ? mpos.x - word(cmd, "X")! : wco.x,
          y: word(cmd, "Y") !== undefined ? mpos.y - word(cmd, "Y")! : wco.y,
          z: word(cmd, "Z") !== undefined ? mpos.z - word(cmd, "Z")! : wco.z,
        };
        push("Idle");
      } else if (/G53/i.test(cmd)) {
        moveTo({ ...sim.mpos, z: word(cmd, "Z") ?? sim.mpos.z });
      } else if (/^\$J=.*G91/i.test(cmd)) {
        const { mpos } = sim;
        moveTo({ x: mpos.x + (word(cmd, "X") ?? 0), y: mpos.y + (word(cmd, "Y") ?? 0), z: mpos.z + (word(cmd, "Z") ?? 0) });
      } else if (/\bG[01]\b/i.test(cmd)) {
        const { mpos, wco } = sim;
        const x = word(cmd, "X");
        const y = word(cmd, "Y");
        const z = word(cmd, "Z");
        moveTo({
          x: x !== undefined ? x + wco.x : mpos.x,
          y: y !== undefined ? y + wco.y : mpos.y,
          z: z !== undefined ? z + wco.z : mpos.z,
        });
      }
      return "ok";
    });
    push("Idle");
  });
}

async function simJogZTo(z: number): Promise<void> {
  await electronApp.evaluate((_e, zz) => {
    (globalThis as unknown as { __sim: { jogZTo: (z: number) => void } }).__sim.jogZTo(zz);
  }, z);
}

test("34-bed-mesh-wizard — step 1: choose the number of points", async () => {
  await keepAlive();
  await installMachineSimulator();
  await window.getByRole("button", { name: /Recalibrate|Calibrate/ }).first().click();
  const wizard = window.getByRole("dialog", { name: "Bed mesh calibration" });
  await wizard.waitFor({ timeout: 5_000 });
  await wizard.getByLabel("Bed mesh name").fill("Cork board");
  const xPoints = wizard.getByLabel("X grid points");
  await xPoints.fill("4");
  await xPoints.blur();
  await window.waitForTimeout(400);
  await shot(window, "34-bed-mesh-wizard.png");
});

test("35-bed-mesh-origin — step 2: home and confirm X0 Y0", async () => {
  const wizard = window.getByRole("dialog", { name: "Bed mesh calibration" });
  await wizard.getByRole("button", { name: /^Next/ }).click();
  await wizard.getByText("Home Automatically").click();
  await wizard.getByRole("button", { name: "Run Homing" }).click();
  await wizard.getByText("Homed. X0 Y0 is at the home position.").waitFor({ timeout: 10_000 });
  await window.waitForTimeout(300);
  await shot(window, "35-bed-mesh-origin.png");
});

test("36-bed-mesh-probe — step 3: probing the bed", async () => {
  const wizard = window.getByRole("dialog", { name: "Bed mesh calibration" });
  await wizard.getByRole("button", { name: /^Next/ }).click();
  const record = wizard.getByRole("button", { name: "Record point" });
  await record.waitFor({ timeout: 10_000 });
  for (let i = 0; i < PROBE_Z.length; i++) {
    await record.waitFor({ timeout: 10_000 });
    await expectEnabled(record);
    // The user lowers the pen until it touches the bed.
    await simJogZTo(PROBE_Z[i]);
    await window.waitForTimeout(150);
    if (i === 5) {
      await shot(window, "36-bed-mesh-probe.png");
    }
    await record.click();
    await window.waitForTimeout(500);
  }
});

test("37-bed-mesh-review — step 4: review the mesh", async () => {
  const wizard = window.getByRole("dialog", { name: "Bed mesh calibration" });
  const next = wizard.getByRole("button", { name: /^Next/ });
  await expectEnabled(next);
  await next.click();
  await wizard.getByRole("img", { name: /Bed mesh heat map/ }).waitFor({ timeout: 5_000 });
  await window.waitForTimeout(400);
  await shot(window, "37-bed-mesh-review.png");
  await wizard.getByRole("button", { name: "Discard" }).click();
  await wizard.waitFor({ state: "detached", timeout: 10_000 });
  await closeSettings();
});

/** Waits for a control to become enabled (the wizard disables while busy). */
async function expectEnabled(locator: ReturnType<Page["locator"]>): Promise<void> {
  for (let i = 0; i < 100 && (await locator.isDisabled()); i++) {
    await window.waitForTimeout(100);
  }
}
