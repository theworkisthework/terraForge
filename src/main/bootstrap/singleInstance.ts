import { app, type BrowserWindow } from "electron";

interface SingleInstanceOptions {
  /** The window to bring forward when the app is launched again. */
  getMainWindow: () => BrowserWindow | null;
  /** Opens a window when a relaunch finds the running app without one. */
  createMainWindow: () => void;
}

/**
 * Makes this process the only terraForge running on its user-data folder.
 *
 * Two copies on one folder cannot share local storage: the second cannot
 * open it, and quietly starts with every setting at its default. So a second
 * launch hands over to the first, which brings its window forward (or opens
 * one if it has none), and the second exits.
 *
 * Returns false when another copy is already running; the caller must then
 * exit before doing anything else. The lock is per user-data folder, so
 * test runs given their own `--user-data-dir` are unaffected.
 */
export function claimSingleInstance({ getMainWindow, createMainWindow }: SingleInstanceOptions): boolean {
  if (!app.requestSingleInstanceLock()) return false;

  app.on("second-instance", () => {
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      createMainWindow();
      return;
    }
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  return true;
}
