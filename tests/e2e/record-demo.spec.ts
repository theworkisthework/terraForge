/**
 * Records the README's quick-demo GIF (docs/resources/terraForge-quick-demo.gif).
 *
 * Run with:
 *   npm run doc:demo
 * (from a Claude Code or other shell, unset ELECTRON_RUN_AS_NODE first)
 *
 * The script drives the app with an on-screen cursor while a background loop
 * takes screenshots; scripts/make-demo-gif.py then turns the frames into the
 * GIF. No machine is needed: the connection, SD card and upload are mocked,
 * and the job is "plotted" by replaying the generated G-code as status
 * reports, so the live plot progress, crosshair and progress bar all move.
 */
import { test } from "@playwright/test";
import { launchApp, closeApp, mockIpcInvoke, mockOpenDialog, pushRendererEvent } from "./helpers";
import type { ElectronApplication, Page } from "playwright";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..", "..");
const FRAMES_DIR = process.env.TF_DEMO_FRAMES ?? path.join(ROOT, "test-results", "demo-frames");

const MACHINE = {
  id: "demo-machine",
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
};

// ─── Artwork ─────────────────────────────────────────────────────────────────

/** A guilloché rosette, 120 mm across: two 12-fold hypotrochoids in a ring. */
function rosetteSvg(): string {
  const size = 120;
  const c = size / 2;
  const curve = (R: number, r: number, d: number, scale: number, turns: number, colour: string, phase = 0) => {
    const pts: string[] = [];
    const steps = 1600;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2 * turns;
      const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
      const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      const a = phase;
      const rx = x * Math.cos(a) - y * Math.sin(a);
      const ry = x * Math.sin(a) + y * Math.cos(a);
      pts.push(`${(c + rx * scale).toFixed(2)},${(c + ry * scale).toFixed(2)}`);
    }
    return `<polyline fill="none" stroke="${colour}" stroke-width="0.4" points="${pts.join(" ")}"/>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}mm" height="${size}mm" viewBox="0 0 ${size} ${size}">
  ${curve(12, 7, 5, 5.2, 7, "#38bdf8")}
  ${curve(12, 5, 4, 4.4, 5, "#e879f9", Math.PI / 12)}
  <circle cx="${c}" cy="${c}" r="58" fill="none" stroke="#fbbf24" stroke-width="0.4"/>
  <circle cx="${c}" cy="${c}" r="55.5" fill="none" stroke="#fbbf24" stroke-width="0.4"/>
</svg>
`;
}

// ─── App session ─────────────────────────────────────────────────────────────

let electronApp: ElectronApplication;
let window: Page;
let userDataDir: string;

test.setTimeout(240_000);

test.beforeAll(async () => {
  ({ electronApp, window, userDataDir } = await launchApp());
  await window.setViewportSize({ width: 1440, height: 900 });

  await mockIpcInvoke(electronApp, "config:getMachineConfigs", [MACHINE]);
  await mockIpcInvoke(electronApp, "fluidnc:connectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:disconnectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:listFiles", []);
  await mockIpcInvoke(electronApp, "fluidnc:sendCommand", "ok");
  await mockIpcInvoke(electronApp, "fluidnc:runFile", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:pauseJob", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:abortJob", undefined);

  // A small fake SD card: uploads are kept, listed and readable.
  await electronApp.evaluate(({ ipcMain, BrowserWindow }) => {
    type Entry = { name: string; path: string; size: number; isDirectory: boolean };
    const files: Record<string, string> = {};
    const listing: Entry[] = [
      { name: "jobs", path: "/jobs", size: 0, isDirectory: true },
      { name: "portrait.gcode", path: "/portrait.gcode", size: 12_480, isDirectory: false },
      { name: "monogram.gcode", path: "/monogram.gcode", size: 5_230, isDirectory: false },
    ];
    const g = globalThis as unknown as { __demo: { files: Record<string, string>; last?: string } };
    g.__demo = { files };
    const send = (ch: string, p: unknown) => BrowserWindow.getAllWindows()[0]?.webContents.send(ch, p);
    for (const ch of ["fluidnc:listSDFiles", "fluidnc:fetchFileText", "fluidnc:uploadGcode"]) {
      ipcMain.removeHandler(ch);
    }
    ipcMain.handle("fluidnc:listSDFiles", async () => listing);
    ipcMain.handle("fluidnc:fetchFileText", async (_e, p: string) => files[p] ?? "");
    ipcMain.handle("fluidnc:uploadGcode", async (_e, taskId: string, content: string, remotePath: string) => {
      const name = remotePath.split("/").pop()!;
      const label = `Uploading ${name}`;
      for (let pct = 0; pct <= 100; pct += 10) {
        send("task:update", { id: taskId, type: "file-upload", label, progress: pct, status: "running" });
        await new Promise((r) => setTimeout(r, 120));
      }
      files[remotePath] = content;
      g.__demo.last = remotePath;
      if (!listing.some((f) => f.path === remotePath)) {
        listing.push({ name, path: remotePath, size: content.length, isDirectory: false });
      }
      send("task:update", { id: taskId, type: "file-upload", label, progress: 100, status: "completed" });
      send("fluidnc:console", "[MSG:Files changed]");
    });
  });

  await window.reload();
  await window.waitForLoadState("domcontentloaded");
  await window.setViewportSize({ width: 1440, height: 900 });
  const selector = window.locator("select[aria-label='Machine selector']").first();
  await selector.waitFor({ timeout: 15_000 });
  await selector.selectOption({ label: MACHINE.name });

  // Start with a clear canvas: no jog panel.
  const closeJog = window.locator("button[aria-label='Close jog controls']");
  if (await closeJog.count()) await closeJog.first().click();
  await installCursor();
});

test.afterAll(async () => {
  if (electronApp) await closeApp(electronApp, userDataDir);
});

// ─── Recording ───────────────────────────────────────────────────────────────

let recording = false;
let recorder: Promise<void> | null = null;

function startRecording(): void {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  recording = true;
  const t0 = Date.now();
  // The app drops a connection that sends nothing; keep the mock alive.
  void (async () => {
    while (recording) {
      await pushRendererEvent(electronApp, "fluidnc:ping", undefined).catch(() => {});
      await new Promise((r) => setTimeout(r, 1000));
    }
  })();
  let n = 0;
  recorder = (async () => {
    while (recording) {
      const buf = await window.screenshot({ type: "png", animations: "allow" }).catch(() => null);
      if (buf) {
        const ms = Date.now() - t0;
        fs.writeFileSync(path.join(FRAMES_DIR, `${String(n++).padStart(5, "0")}_${ms}.png`), buf);
      }
    }
  })();
}

async function stopRecording(): Promise<void> {
  recording = false;
  await recorder;
}

// ─── On-screen cursor ────────────────────────────────────────────────────────
//
// Screenshots don't include the system pointer, so a drawn one follows the
// real mouse. Clicks show a brief ring.

let cursor = { x: 720, y: 450 };

async function installCursor(): Promise<void> {
  await window.evaluate(({ x, y }) => {
    const el = document.createElement("div");
    el.id = "demo-cursor";
    el.innerHTML =
      '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L13.5 22.6 L10 15.2 L17 15.2 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(el.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      zIndex: "2147483647",
      pointerEvents: "none",
      marginLeft: "-2px",
      marginTop: "-2px",
      filter: "drop-shadow(0 1px 2px rgba(0,0,0,.5))",
    });
    document.body.appendChild(el);
  }, cursor);
}

async function placeCursor(x: number, y: number): Promise<void> {
  await window.evaluate(({ x, y }) => {
    const el = document.getElementById("demo-cursor");
    if (el) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
  }, { x, y });
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Glides the mouse (and drawn cursor) to x, y. */
async function glide(x: number, y: number, ms = 600): Promise<void> {
  const from = { ...cursor };
  const steps = Math.max(8, Math.round(ms / 25));
  for (let i = 1; i <= steps; i++) {
    const t = ease(i / steps);
    const px = from.x + (x - from.x) * t;
    const py = from.y + (y - from.y) * t;
    await window.mouse.move(px, py);
    await placeCursor(px, py);
    await window.waitForTimeout(ms / steps);
  }
  cursor = { x, y };
}

async function ripple(): Promise<void> {
  await window.evaluate(({ x, y }) => {
    const r = document.createElement("div");
    Object.assign(r.style, {
      position: "fixed",
      left: `${x - 14}px`,
      top: `${y - 14}px`,
      width: "28px",
      height: "28px",
      borderRadius: "50%",
      border: "2px solid rgba(255,255,255,.85)",
      zIndex: "2147483646",
      pointerEvents: "none",
      transition: "transform .45s ease-out, opacity .45s ease-out",
    });
    document.body.appendChild(r);
    requestAnimationFrame(() => {
      r.style.transform = "scale(1.8)";
      r.style.opacity = "0";
    });
    setTimeout(() => r.remove(), 600);
  }, cursor);
}

async function centreOf(target: ReturnType<Page["locator"]>): Promise<{ x: number; y: number }> {
  await target.waitFor({ timeout: 15_000 });
  const box = await target.boundingBox();
  if (!box) throw new Error("no bounding box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function clickOn(target: ReturnType<Page["locator"]>, ms = 600): Promise<void> {
  const { x, y } = await centreOf(target);
  await glide(x, y, ms);
  await window.waitForTimeout(150);
  await ripple();
  await target.click();
}

async function drag(to: { x: number; y: number }, ms = 900): Promise<void> {
  await window.mouse.down();
  await glide(to.x, to.y, ms);
  await window.mouse.up();
}

/** Screen positions of the selected import's handles, read from their cursors. */
async function handles(): Promise<{ corner: { x: number; y: number }; rotate: { x: number; y: number } }> {
  return window.evaluate(() => {
    const circles = Array.from(document.querySelectorAll<SVGCircleElement>("circle")).filter((c) =>
      (c.style.cursor ?? "") !== "",
    );
    const centre = (c: Element) => {
      const r = c.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const resize = circles.filter((c) => /resize/.test(c.style.cursor)).map(centre);
    const rot = circles.find((c) => /url\(/.test(c.style.cursor));
    const corner = resize.reduce((a, b) => (b.x + b.y > a.x + a.y ? b : a));
    return { corner, rotate: rot ? centre(rot) : corner };
  });
}

// ─── Plot simulation ─────────────────────────────────────────────────────────

async function playJob(durationMs: number): Promise<void> {
  const gcode = await electronApp.evaluate(() => {
    const d = (globalThis as unknown as { __demo: { files: Record<string, string>; last?: string } }).__demo;
    return d.last ? d.files[d.last] : "";
  });
  const lines = gcode.split("\n");
  const moves: { line: number; x: number; y: number; z: number }[] = [];
  let x = 0;
  let y = 0;
  let z = 5;
  lines.forEach((raw, i) => {
    const code = raw.split(";")[0];
    if (!/\bG[01]\b/i.test(code)) return;
    const w = (a: string) => {
      const m = code.match(new RegExp(`${a}\\s*(-?[\\d.]+)`, "i"));
      return m ? Number(m[1]) : undefined;
    };
    x = w("X") ?? x;
    y = w("Y") ?? y;
    z = w("Z") ?? z;
    moves.push({ line: i + 1, x, y, z });
  });
  const total = lines.length;
  const ticks = Math.round(durationMs / 60);
  const t0 = Date.now();
  for (let k = 1; k <= ticks; k++) {
    const m = moves[Math.min(moves.length - 1, Math.floor((k / ticks) * moves.length))];
    const pos = `${m.x.toFixed(3)},${m.y.toFixed(3)},${m.z.toFixed(3)}`;
    await pushRendererEvent(electronApp, "fluidnc:ping", undefined);
    await pushRendererEvent(electronApp, "fluidnc:status", {
      raw: `<Run|MPos:${pos}|WPos:${pos}|FS:3000,0|Ln:${m.line},${total}>`,
      state: "Run",
      mpos: { x: m.x, y: m.y, z: m.z },
      wpos: { x: m.x, y: m.y, z: m.z },
      lineNum: m.line,
      lineTotal: total,
    });
    const wait = t0 + (k * durationMs) / ticks - Date.now();
    if (wait > 0) await window.waitForTimeout(wait);
  }
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,5.000|WPos:0.000,0.000,5.000|FS:0,0>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 5 },
    wpos: { x: 0, y: 0, z: 5 },
  });
}

// ─── The demo ────────────────────────────────────────────────────────────────

test("record the quick demo", async () => {
  const svgPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tf-demo-")), "rosette.svg");
  fs.writeFileSync(svgPath, rosetteSvg());

  await glide(700, 420, 10);
  startRecording();
  await window.waitForTimeout(1200);

  // Connect.
  await clickOn(window.locator("button:has-text('Connect')"));
  await pushRendererEvent(electronApp, "fluidnc:ping", undefined);
  await pushRendererEvent(electronApp, "fluidnc:status", {
    raw: "<Idle|MPos:0.000,0.000,5.000|WPos:0.000,0.000,5.000|FS:0,0>",
    state: "Idle",
    mpos: { x: 0, y: 0, z: 5 },
    wpos: { x: 0, y: 0, z: 5 },
  });
  await window.locator("button:has-text('Disconnect')").waitFor({ timeout: 10_000 });
  await window.waitForTimeout(1200);

  // An A4 page of black card, drawn with a white pen.
  const pageSelect = window.locator("header select").nth(1);
  await clickOn(pageSelect);
  await pageSelect.selectOption({ label: "A4" });
  await window.waitForTimeout(900);
  const paper = window.locator("input[aria-label='Paper colour']");
  const { x: px, y: py } = await centreOf(paper);
  await glide(px, py, 600);
  await ripple();
  await paper.fill("#141414");
  await window.waitForTimeout(600);
  const pen = window.locator("input[aria-label='Pen colour']");
  const { x: qx, y: qy } = await centreOf(pen);
  await glide(qx, qy, 400);
  await ripple();
  await pen.fill("#ffffff");
  await window.waitForTimeout(900);

  // Import the artwork, in the origin corner, and select it.
  await mockOpenDialog(electronApp, svgPath);
  await clickOn(window.locator("button:has-text('Import')"));
  await window.locator("text=rosette").first().waitFor({ timeout: 15_000 });
  await window.waitForTimeout(900);
  await clickOn(window.locator("aside:last-of-type").getByText("rosette", { exact: true }).first());
  await window.waitForTimeout(500);

  // Scale it to fit inside the page margin.
  await clickOn(window.locator("label", { hasText: "Scale to template" }).locator("input"), 700);
  await clickOn(window.locator("input[aria-label='Scale to template margin']"), 400);
  await clickOn(window.locator("button[title^='Fit to margin']"), 500);
  await window.waitForTimeout(700);

  // Centre it on the page.
  await clickOn(window.locator("label", { hasText: "Align to template" }).locator("input"), 700);
  await clickOn(window.locator("label", { hasText: /^Margin$/ }).first().locator("input"), 400);
  await clickOn(window.locator("button[title^='Centre horizontally']").first(), 500);
  await window.waitForTimeout(400);
  await clickOn(window.locator("button[title^='Centre vertically']").first(), 500);
  await window.waitForTimeout(700);
  const main = (await window.locator("main").first().boundingBox())!;

  // Rotate it.
  const h = await handles();
  await glide(h.rotate.x, h.rotate.y, 600);
  await window.waitForTimeout(150);
  await drag({ x: h.rotate.x + 90, y: h.rotate.y + 25 }, 1000);
  await window.waitForTimeout(900);

  // Generate and upload.
  await clickOn(window.locator("button:has-text('Generate G-code')"));
  await window.locator("h2:has-text('Generate G-code')").waitFor({ timeout: 5_000 });
  await window.waitForTimeout(1300);
  await clickOn(window.locator("button").filter({ hasText: /^Generate$/ }));
  await window.locator("[data-testid^='file-row-'][data-testid$='.gcode']").last().waitFor({ timeout: 30_000 });
  await window.waitForTimeout(2200);

  // Run it.
  const start = window.getByRole("button", { name: "Start job", exact: true });
  await clickOn(start);
  await window.waitForTimeout(400);
  await glide(main.x + main.width * 0.85, main.y + main.height * 0.92, 800);
  await playJob(16_000);
  await window.waitForTimeout(2500);

  await stopRecording();
});
