import { describe, it, expect, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useGestureCursor } from "./useGestureCursor";

const lockStyles = () => document.head.querySelectorAll("style[data-gesture-cursor]");

describe("useGestureCursor", () => {
  afterEach(() => lockStyles().forEach((s) => s.remove()));

  it("adds nothing while no gesture is active", () => {
    renderHook(() => useGestureCursor(undefined));
    expect(lockStyles()).toHaveLength(0);
  });

  it("holds the cursor on every element during a gesture", () => {
    renderHook(() => useGestureCursor("grabbing"));
    expect(lockStyles()).toHaveLength(1);
    expect(lockStyles()[0].textContent).toContain("cursor: grabbing !important");
  });

  it("releases the cursor when the gesture ends or unmounts", () => {
    const { rerender, unmount } = renderHook(({ c }) => useGestureCursor(c), {
      initialProps: { c: "grabbing" as string | undefined },
    });
    rerender({ c: undefined });
    expect(lockStyles()).toHaveLength(0);
    rerender({ c: "grabbing" });
    unmount();
    expect(lockStyles()).toHaveLength(0);
  });
});
