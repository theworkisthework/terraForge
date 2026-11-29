/**
 * E2E: scheduling a job to start later.
 *
 * The scheduler itself is not mocked: the dialog sends the request to the
 * real main-process JobScheduler, and its updates drive the Job panel.
 * Connecting and the SD listing are mocked as in connected-file-browser.
 */
import { test, expect } from "@playwright/test";
import { launchApp, closeApp, mockIpcInvoke, pushRendererEvent } from "./helpers";
import type { ElectronApplication, Page } from "playwright";

let electronApp: ElectronApplication;
let window: Page;
let userDataDir: string;

const TEST_CONFIG = {
  id: "e2e-schedule",
  name: "E2E Schedule Machine",
  connection: { type: "wifi" as const, host: "127.0.0.1", port: 80, wsPort: 81 },
  bedWidth: 300,
  bedHeight: 300,
  penUpCommand: "M3S0",
  penDownCommand: "M3S1",
  penDownDelayMs: 50,
  penUpDelayMs: 0,
  penType: "solenoid-hardware" as const,
  maxSpeed: 3000,
  travelSpeed: 3000,
};

const ROOT_FILES = [{ name: "plot.gcode", path: "/plot.gcode", size: 2048, isDirectory: false }];

test.beforeAll(async () => {
  ({ electronApp, window, userDataDir } = await launchApp());
  await mockIpcInvoke(electronApp, "config:getMachineConfigs", [TEST_CONFIG]);
  await mockIpcInvoke(electronApp, "fluidnc:connectWebSocket", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:listSDFiles", ROOT_FILES);
  await mockIpcInvoke(electronApp, "fluidnc:listFiles", []);
  await mockIpcInvoke(electronApp, "fluidnc:runFile", undefined);
  await mockIpcInvoke(electronApp, "fluidnc:fetchFileText", "G21\nG90\nG0 X0 Y0\nG1 X50 Y50 F1000\n");

  await window.reload();
  await window.waitForLoadState("domcontentloaded");
  const selector = window.locator("select[aria-label='Machine selector']").first();
  await selector.waitFor({ timeout: 15_000 });
  await selector.selectOption({ label: TEST_CONFIG.name });
  await window.locator("button:has-text('Connect')").click();
  await pushRendererEvent(electronApp, "fluidnc:ping", undefined);
  await expect(window.locator("text=Connected").first()).toBeVisible({ timeout: 10_000 });
  await window.locator("[data-testid='file-row-plot.gcode']").click();
});

test.afterAll(async () => {
  if (electronApp) await closeApp(electronApp, userDataDir);
});

test("schedules a job after a delay, shows a countdown, and cancels it", async () => {
  await window.getByRole("button", { name: "Schedule job" }).click();
  const dialog = window.getByRole("dialog", { name: "Schedule Job" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("radio").nth(1).check();
  await dialog.getByLabel("Hours").fill("1");
  await dialog.getByLabel("Minutes").fill("30");
  await expect(dialog).toContainText("(in 1h 30m)");
  if (process.env.TF_SCHEDULE_SHOTS) await window.screenshot({ path: `${process.env.TF_SCHEDULE_SHOTS}/dialog.png` });
  await dialog.getByRole("button", { name: "Schedule" }).click();

  const panel = window.getByRole("status", { name: "Scheduled job" });
  await expect(panel).toContainText("plot.gcode", { timeout: 5000 });
  await expect(panel).toContainText(/in 1h (29|30)m/);
  await expect(window.getByRole("button", { name: "Start job", exact: true })).toHaveCount(0);
  if (process.env.TF_SCHEDULE_SHOTS) await window.screenshot({ path: `${process.env.TF_SCHEDULE_SHOTS}/panel.png` });

  await panel.getByRole("button", { name: "Cancel schedule" }).click();
  await expect(panel).toHaveCount(0);
  await expect(window.getByRole("button", { name: "Start job", exact: true })).toBeVisible();
});

test("asks before starting a job whose start was missed", async () => {
  await pushRendererEvent(electronApp, "scheduler:update", {
    id: "x",
    name: "plot.gcode",
    remotePath: "/plot.gcode",
    filesystem: "sd",
    startAt: Date.now() - 2 * 60 * 60_000,
    previewPath: "/plot.gcode",
    state: "overdue",
  });
  const prompt = window.getByRole("dialog", { name: "Scheduled Start Missed" });
  await expect(prompt).toBeVisible();
  if (process.env.TF_SCHEDULE_SHOTS) await window.screenshot({ path: `${process.env.TF_SCHEDULE_SHOTS}/overdue.png` });
  // The main process holds no such job, so it ignores the answer; clear the mirror by hand.
  await prompt.getByRole("button", { name: "Don't start" }).click();
  await pushRendererEvent(electronApp, "scheduler:update", null);
  await expect(prompt).toHaveCount(0);
});
