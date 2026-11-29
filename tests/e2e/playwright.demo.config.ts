// @ts-check
import { defineConfig } from "@playwright/test";

/**
 * Playwright configuration for recording the README demo GIF only.
 *
 * Run via:
 *   npm run doc:demo
 */
export default defineConfig({
  testDir: ".",
  testMatch: "**/record-demo.spec.ts",
  timeout: 240_000,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
});
