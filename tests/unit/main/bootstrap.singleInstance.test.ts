import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const handlers = new Map<string, (...args: unknown[]) => void>();
  return {
    handlers,
    requestSingleInstanceLock: vi.fn(() => true),
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      handlers.set(event, handler);
    }),
  };
});

vi.mock("electron", () => ({
  app: {
    requestSingleInstanceLock: mocks.requestSingleInstanceLock,
    on: mocks.on,
  },
}));

import { claimSingleInstance } from "../../../src/main/bootstrap/singleInstance";

function fakeWindow({ destroyed = false, minimized = false } = {}) {
  return {
    isDestroyed: vi.fn(() => destroyed),
    isMinimized: vi.fn(() => minimized),
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
  };
}

describe("claimSingleInstance", () => {
  beforeEach(() => {
    mocks.handlers.clear();
    mocks.on.mockClear();
    mocks.requestSingleInstanceLock.mockReset();
    mocks.requestSingleInstanceLock.mockReturnValue(true);
  });

  it("returns false and registers nothing when another copy holds the lock", () => {
    mocks.requestSingleInstanceLock.mockReturnValue(false);
    const createMainWindow = vi.fn();

    expect(claimSingleInstance({ getMainWindow: () => null, createMainWindow })).toBe(false);
    expect(mocks.on).not.toHaveBeenCalled();
    expect(createMainWindow).not.toHaveBeenCalled();
  });

  it("returns true and listens for later launches when it gets the lock", () => {
    expect(claimSingleInstance({ getMainWindow: () => null, createMainWindow: vi.fn() })).toBe(true);
    expect(mocks.handlers.has("second-instance")).toBe(true);
  });

  it("brings a minimised window back and focuses it on a second launch", () => {
    const win = fakeWindow({ minimized: true });
    const createMainWindow = vi.fn();
    claimSingleInstance({ getMainWindow: () => win as never, createMainWindow });

    mocks.handlers.get("second-instance")!();

    expect(win.restore).toHaveBeenCalled();
    expect(win.show).toHaveBeenCalled();
    expect(win.focus).toHaveBeenCalled();
    expect(createMainWindow).not.toHaveBeenCalled();
  });

  it("does not restore a window that is not minimised", () => {
    const win = fakeWindow();
    claimSingleInstance({ getMainWindow: () => win as never, createMainWindow: vi.fn() });

    mocks.handlers.get("second-instance")!();

    expect(win.restore).not.toHaveBeenCalled();
    expect(win.focus).toHaveBeenCalled();
  });

  it("opens a window when the running app has none", () => {
    const createMainWindow = vi.fn();
    claimSingleInstance({ getMainWindow: () => null, createMainWindow });

    mocks.handlers.get("second-instance")!();

    expect(createMainWindow).toHaveBeenCalledTimes(1);
  });

  it("opens a window when the last one was destroyed", () => {
    const createMainWindow = vi.fn();
    const win = fakeWindow({ destroyed: true });
    claimSingleInstance({ getMainWindow: () => win as never, createMainWindow });

    mocks.handlers.get("second-instance")!();

    expect(createMainWindow).toHaveBeenCalledTimes(1);
    expect(win.focus).not.toHaveBeenCalled();
  });
});
