import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ZeroZSplitButton } from "@renderer/components/JogControls/ZeroZSplitButton";
import type { ZeroZMode } from "@renderer/features/machine/utils/puckZero";

function setup(
  props: Partial<{
    mode: ZeroZMode;
    puckHeightMM: number | undefined;
    disabled: boolean;
    disabledReason: string;
  }> = {},
) {
  const onZero = vi.fn().mockResolvedValue(undefined);
  const onModeChange = vi.fn();
  const allProps = {
    mode: "paper" as ZeroZMode,
    puckHeightMM: 3 as number | undefined,
    disabled: false,
    onZero,
    onModeChange,
    ...props,
  };
  const utils = render(<ZeroZSplitButton {...allProps} />);
  const rerender = (next: Partial<typeof allProps>) =>
    utils.rerender(<ZeroZSplitButton {...allProps} {...next} />);
  return { onZero, onModeChange, rerender };
}

const optionsButton = () => screen.getByRole("button", { name: "Zero Z options" });

describe("ZeroZSplitButton", () => {
  describe("without a puck height", () => {
    it("is a plain Zero Z button with no menu", async () => {
      const { onZero } = setup({ puckHeightMM: undefined });
      expect(screen.queryByRole("button", { name: "Zero Z options" })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Zero Z" }));
      expect(onZero).toHaveBeenCalledOnce();
    });

    it("is plain even if the stored mode is puck", () => {
      setup({ puckHeightMM: undefined, mode: "puck" });
      expect(screen.getByRole("button", { name: "Zero Z" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Zero Z on puck" })).not.toBeInTheDocument();
    });

    it("is disabled when zeroing is unavailable", () => {
      setup({ puckHeightMM: undefined, disabled: true });
      expect(screen.getByRole("button", { name: "Zero Z" })).toBeDisabled();
    });
  });

  describe("face", () => {
    it("shows 0 in paper mode", () => {
      setup({ mode: "paper" });
      expect(screen.getByRole("button", { name: "Zero Z" })).toHaveTextContent("0");
    });

    it("shows the formatted puck height in puck mode", () => {
      setup({ mode: "puck", puckHeightMM: 2.5 });
      expect(screen.getByRole("button", { name: "Zero Z on puck" })).toHaveTextContent("2.5");
    });

    it("zeroes without opening the menu", async () => {
      const { onZero } = setup({ mode: "puck" });
      await userEvent.click(screen.getByRole("button", { name: "Zero Z on puck" }));
      expect(onZero).toHaveBeenCalledOnce();
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });

  describe("menu", () => {
    it("opens from the options part and reflects the current mode", async () => {
      setup({ mode: "puck" });
      expect(optionsButton()).toHaveAttribute("aria-expanded", "false");
      await userEvent.click(optionsButton());

      expect(optionsButton()).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("menuitemradio", { name: /Zero on paper/ })).toHaveAttribute("aria-checked", "false");
      expect(screen.getByRole("menuitemradio", { name: "Zero on puck (3.00 mm)" })).toHaveAttribute("aria-checked", "true");
    });

    it("reports the chosen mode and closes", async () => {
      const { onModeChange, onZero } = setup({ mode: "paper" });
      await userEvent.click(optionsButton());
      await userEvent.click(screen.getByRole("menuitemradio", { name: /Zero on puck/ }));

      expect(onModeChange).toHaveBeenCalledWith("puck");
      expect(onZero).not.toHaveBeenCalled();
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    it("toggles closed from the options part", async () => {
      setup();
      await userEvent.click(optionsButton());
      await userEvent.click(optionsButton());
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    it("closes on Escape without changing mode", async () => {
      const { onModeChange } = setup();
      await userEvent.click(optionsButton());
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(onModeChange).not.toHaveBeenCalled();
    });

    it("closes on a click outside without changing mode", async () => {
      const { onModeChange } = setup();
      await userEvent.click(optionsButton());
      const backdrop = document.querySelector(".fixed.inset-0") as HTMLElement;
      expect(backdrop).not.toBeNull();
      await userEvent.click(backdrop);
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(onModeChange).not.toHaveBeenCalled();
    });

    it("closes if the button becomes disabled while open", async () => {
      const { rerender } = setup();
      await userEvent.click(optionsButton());
      expect(screen.getByRole("menu")).toBeInTheDocument();
      rerender({ disabled: true });
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });

  it("disables both parts when zeroing is unavailable", () => {
    setup({ disabled: true });
    expect(screen.getByRole("button", { name: "Zero Z" })).toBeDisabled();
    expect(optionsButton()).toBeDisabled();
  });
});
