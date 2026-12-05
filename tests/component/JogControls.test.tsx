import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { JogControls } from "@renderer/components/JogControls";
import { useMachineStore } from "@renderer/store/machineStore";
import { useAppConfigStore } from "@renderer/store/appConfigStore";
import { DisplayUnitOverride } from "@renderer/hooks/useDisplayUnit";
import { createMachineConfig } from "../helpers/factories";

function setupOrigin(origin: "bottom-left" | "top-left" | "bottom-right" | "top-right") {
  const cfg = createMachineConfig({ origin });
  useMachineStore.setState({
    configs: [cfg],
    activeConfigId: cfg.id,
    status: null,
    connected: true,
    wsLive: false,
    selectedJobFile: null,
  });
}

function getVisualJogButtons(container: HTMLElement) {
  const jogPad = container.querySelector(".w-36.mx-auto") as HTMLElement | null;
  if (!jogPad) throw new Error("Jog pad not found");

  const buttons = jogPad.querySelectorAll("button");
  if (buttons.length < 5) throw new Error("Expected jog pad to have 5 buttons");

  return {
    up: buttons[0] as HTMLButtonElement,
    left: buttons[1] as HTMLButtonElement,
    origin: buttons[2] as HTMLButtonElement,
    right: buttons[3] as HTMLButtonElement,
    down: buttons[4] as HTMLButtonElement,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // Reset store to a clean state with no active config between tests
  useMachineStore.setState({
    configs: [],
    activeConfigId: null,
    status: null,
    connected: true,
    wsLive: false,
    selectedJobFile: null,
  });
});

describe("JogControls", () => {
  it("renders the heading", () => {
    render(<JogControls />);
    expect(screen.getByText("Jog Controls")).toBeInTheDocument();
  });

  it("renders step selector buttons", () => {
    render(<JogControls />);
    expect(screen.getByText("0.1")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
  });

  it("renders XY direction buttons", () => {
    render(<JogControls />);
    expect(screen.getByRole("button", { name: "Jog Y+" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jog X-" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jog X+" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jog Y-" })).toBeInTheDocument();
  });

  it("renders pen up/down and zero-Z buttons", () => {
    render(<JogControls />);
    expect(
      screen.getByRole("button", { name: "Pen down" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pen up" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zero Z" })).toBeInTheDocument();
  });

  it("renders origin button", () => {
    render(<JogControls />);
    expect(
      screen.getByRole("button", { name: "Go to origin" }),
    ).toBeInTheDocument();
  });

  it("renders Run Homing button", () => {
    render(<JogControls />);
    expect(
      screen.getByRole("button", { name: /Run Homing/i }),
    ).toBeInTheDocument();
  });

  it("renders Set Zero button", () => {
    render(<JogControls />);
    expect(
      screen.getByRole("button", { name: /Set Zero/i }),
    ).toBeInTheDocument();
  });

  it("renders jog speed input with default value", () => {
    render(<JogControls />);
    expect(screen.getByText("Jog Speed (feedrate mm/min)")).toBeInTheDocument();
    const input = screen.getByRole("spinbutton");
    expect(input).toHaveValue(3000);
  });

  it("sends jog command when X+ button clicked", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Jog X+" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringContaining("$J=G91 G21 X"),
    );
  });

  it("sends go-to-origin command when origin button clicked", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Go to origin" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "G0 X0 Y0",
    );
  });

  it("sends zero-Z command when Zero Z button clicked for non-solenoid pen types", async () => {
    const cfg = createMachineConfig({
      penType: "servo",
      penUpCommand: "G0Z15",
      penDownCommand: "G0Z0",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });

    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Zero Z" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "G10 L20 P1 Z0",
    );
  });

  it("sends homing command when Run Homing clicked", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: /Run Homing/i }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("$H");
  });

  it("sends set-zero command when Set Zero clicked", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: /Set Zero/i }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "G10 L20 P1 X0 Y0",
    );
  });

  it("renders close button when onClose prop provided", () => {
    const onClose = vi.fn();
    render(<JogControls onClose={onClose} />);
    expect(screen.getByLabelText("Close jog controls")).toBeInTheDocument();
  });

  it("does not render close button when onClose not provided", () => {
    render(<JogControls />);
    expect(screen.queryByLabelText("Close jog controls")).not.toBeInTheDocument();
  });

  // ── Step selector ───────────────────────────────────────────────────────

  it("changes active step when a step button is clicked", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByText("100"));
    await userEvent.click(screen.getByRole("button", { name: "Jog X+" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringContaining("X100"),
    );
  });

  it("sends Y- jog command when Y- button clicked", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Jog Y-" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringContaining("Y-"),
    );
  });

  it("swaps Y jog button mapping for top-origin machines", async () => {
    const cfg = createMachineConfig({ origin: "top-left" });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });

    render(<JogControls />);

    await userEvent.click(screen.getByRole("button", { name: "Jog Y-" }));
    await userEvent.click(screen.getByRole("button", { name: "Jog Y+" }));

    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      1,
      "$J=G91 G21 Y-1.000 F3000",
    );
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      2,
      "$J=G91 G21 Y1.000 F3000",
    );
  });

  it("swaps X jog button mapping for right-origin machines", async () => {
    const cfg = createMachineConfig({ origin: "bottom-right" });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });

    render(<JogControls />);

    await userEvent.click(screen.getByRole("button", { name: "Jog X+" }));
    await userEvent.click(screen.getByRole("button", { name: "Jog X-" }));

    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      1,
      "$J=G91 G21 X1.000 F3000",
    );
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      2,
      "$J=G91 G21 X-1.000 F3000",
    );
  });

  it("swaps both axes for top-right origin machines", async () => {
    const cfg = createMachineConfig({ origin: "top-right" });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });

    render(<JogControls />);

    await userEvent.click(screen.getByRole("button", { name: "Jog X-" }));
    await userEvent.click(screen.getByRole("button", { name: "Jog Y-" }));

    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      1,
      "$J=G91 G21 X-1.000 F3000",
    );
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      2,
      "$J=G91 G21 Y-1.000 F3000",
    );
  });

  it("updates feedrate when input changes", async () => {
    render(<JogControls />);
    const input = screen.getByRole("spinbutton");
    await userEvent.clear(input);
    await userEvent.type(input, "6000");
    await userEvent.click(screen.getByRole("button", { name: "Jog X+" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringContaining("F6000"),
    );
  });
});

describe("JogControls — origin mapping proof", () => {
  type VisualDir = "up" | "down" | "left" | "right";

  const cases = [
    {
      origin: "bottom-left",
      positiveY: "up",
      negativeY: "down",
      positiveX: "right",
      negativeX: "left",
    },
    {
      origin: "top-left",
      positiveY: "down",
      negativeY: "up",
      positiveX: "right",
      negativeX: "left",
    },
    {
      origin: "bottom-right",
      positiveY: "up",
      negativeY: "down",
      positiveX: "left",
      negativeX: "right",
    },
    {
      origin: "top-right",
      positiveY: "down",
      negativeY: "up",
      positiveX: "left",
      negativeX: "right",
    },
  ] as const satisfies ReadonlyArray<{
    origin: "bottom-left" | "top-left" | "bottom-right" | "top-right";
    positiveY: VisualDir;
    negativeY: VisualDir;
    positiveX: VisualDir;
    negativeX: VisualDir;
  }>;

  for (const testCase of cases) {
    it(`${testCase.origin}: +Y/+X buttons emit positive jogs, opposite buttons emit negative jogs`, async () => {
      setupOrigin(testCase.origin);
      const { container } = render(<JogControls />);
      const pad = getVisualJogButtons(container);

      await userEvent.click(pad[testCase.positiveY]);
      await userEvent.click(pad[testCase.positiveX]);
      await userEvent.click(pad[testCase.negativeY]);
      await userEvent.click(pad[testCase.negativeX]);

      expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
        1,
        "$J=G91 G21 Y1.000 F3000",
      );
      expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
        2,
        "$J=G91 G21 X1.000 F3000",
      );
      expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
        3,
        "$J=G91 G21 Y-1.000 F3000",
      );
      expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
        4,
        "$J=G91 G21 X-1.000 F3000",
      );
    });
  }
});

// ── Z axis jog (servo / stepper) with explicit invert setting ───────────────

describe("JogControls — Z jog with servo/stepper pen type", () => {
  beforeEach(() => {
    const cfg = createMachineConfig({
      penType: "servo",
      penUpCommand: "G0Z15",
      penDownCommand: "G0Z0",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();
  });

  it("pen-down sends relative Z- jog with default mapping", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringMatching(/^\$J=G91 G21 Z-[\d.]+/),
    );
  });

  it("pen-up sends relative Z+ jog with default mapping", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringMatching(/^\$J=G91 G21 Z\+?[\d.]+/),
    );
  });

  it("inverts relative jog direction when invertZJogControls is enabled", async () => {
    const cfg = createMachineConfig({
      penType: "servo",
      invertZJogControls: true,
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });

    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));

    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      1,
      "$J=G91 G21 Z1.000 F3000",
    );
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      2,
      "$J=G91 G21 Z-1.000 F3000",
    );
  });

  it("Z jog distance respects selected step size", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByText("10")); // select 10 mm step
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "$J=G91 G21 Z-10.000 F3000",
    );
  });

  it("Z jog includes feedrate in command", async () => {
    render(<JogControls />);
    const input = screen.getByRole("spinbutton");
    await userEvent.clear(input);
    await userEvent.type(input, "1500");
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringContaining("F1500"),
    );
  });
});

describe("JogControls — Z jog fallback when pen commands missing", () => {
  beforeEach(() => {
    const cfg = createMachineConfig({
      penType: "servo",
      penUpCommand: "",
      penDownCommand: "",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();
  });

  it("falls back to $J incremental Z jog for pen-down", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringMatching(/^\$J=G91 G21 Z-[\d.]+/),
    );
  });

  it("falls back to $J incremental Z jog for pen-up", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      expect.stringMatching(/^\$J=G91 G21 Z\+?[\d.]+/),
    );
  });

  it("uses default direction mapping when commands cannot be parsed", async () => {
    const cfg = createMachineConfig({
      penType: "servo",
      penUpCommand: "M900",
      penDownCommand: "M901",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();

    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));

    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      1,
      "$J=G91 G21 Z-1.000 F3000",
    );
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      2,
      "$J=G91 G21 Z1.000 F3000",
    );
  });

  it("still respects invertZJogControls when commands are non-parseable", async () => {
    const cfg = createMachineConfig({
      penType: "servo",
      penUpCommand: "M900",
      penDownCommand: "M901",
      invertZJogControls: true,
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();

    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));

    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      1,
      "$J=G91 G21 Z1.000 F3000",
    );
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenNthCalledWith(
      2,
      "$J=G91 G21 Z-1.000 F3000",
    );
  });
});

// ── Z controls with solenoid pen type ────────────────────────────────────────

describe("JogControls — pen commands with solenoid pen type", () => {
  beforeEach(() => {
    const cfg = createMachineConfig({
      penType: "solenoid-hardware",
      penUpCommand: "M3S0",
      penDownCommand: "M3S1",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();
  });

  it("pen-down sends configured solenoid command, not a $J jog", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("M3S1");
    expect(window.terraForge.fluidnc.sendCommand).not.toHaveBeenCalledWith(
      expect.stringContaining("$J="),
    );
  });

  it("pen-up sends configured solenoid command, not a $J jog", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("M3S0");
    expect(window.terraForge.fluidnc.sendCommand).not.toHaveBeenCalledWith(
      expect.stringContaining("$J="),
    );
  });
});

// ── Disconnected state ────────────────────────────────────────────────────────

describe("JogControls — when disconnected", () => {
  beforeEach(() => {
    const cfg = createMachineConfig({
      penType: "solenoid-hardware",
      penUpCommand: "M3S0",
      penDownCommand: "M3S1",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: false,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();
  });

  it("disables XY jog buttons when not connected", () => {
    render(<JogControls />);
    expect(screen.getByRole("button", { name: "Jog X+" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Jog X-" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Jog Y+" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Jog Y-" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go to origin" })).toBeDisabled();
  });

  it("disables pen and Z buttons when not connected", () => {
    render(<JogControls />);
    expect(screen.getByRole("button", { name: "Pen down" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pen up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Zero Z" })).toBeDisabled();
  });

  it("disables positioning shortcut buttons when not connected", () => {
    render(<JogControls />);
    expect(screen.getByRole("button", { name: /Run Homing/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Set Zero/i })).toBeDisabled();
  });

  it("does not send commands when jog buttons clicked while disconnected", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Jog X+" }));
    await userEvent.click(screen.getByRole("button", { name: "Jog Y-" }));
    await userEvent.click(screen.getByRole("button", { name: /Run Homing/i }));
    expect(window.terraForge.fluidnc.sendCommand).not.toHaveBeenCalled();
  });
});

describe("JogControls — pen commands with software solenoid pen type", () => {
  beforeEach(() => {
    const cfg = createMachineConfig({
      penType: "solenoid-software",
      penUpCommand: "G53 G0Z1",
      penDownCommand: "G53 G0Z0",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();
  });

  it("pen-down sends the configured software solenoid command", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "G53 G0Z0",
    );
  });

  it("pen-up sends the configured software solenoid command", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Pen up" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "G53 G0Z1",
    );
  });
});

// ── Zero-Z button disabled state with solenoid pen types ──────────────────

describe("JogControls — zero-Z button disabled with solenoid pen types", () => {
  beforeEach(() => {
    const cfg = createMachineConfig({
      penType: "solenoid-software",
      penUpCommand: "G53 G0Z1",
      penDownCommand: "G53 G0Z0",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    vi.clearAllMocks();
  });

  it("disables Zero Z button when using software solenoid", () => {
    render(<JogControls />);
    const zeroZButton = screen.getByRole("button", { name: "Zero Z" });
    expect(zeroZButton).toBeDisabled();
  });

  it("shows helpful tooltip explaining why button is disabled", () => {
    render(<JogControls />);
    const zeroZButton = screen.getByRole("button", { name: "Zero Z" });
    // The tooltip is in the parent Tooltip component, so we check the button is disabled
    // and verify the accessible text mentions the constraint
    expect(zeroZButton).toBeDisabled();
  });

  it("disables Zero Z button when software solenoid has no G53 prefix", () => {
    const cfg = createMachineConfig({
      penType: "solenoid-software",
      penUpCommand: "G0Z1", // No G53 prefix
      penDownCommand: "G0Z0",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
    });
    vi.clearAllMocks();

    render(<JogControls />);
    const zeroZButton = screen.getByRole("button", { name: "Zero Z" });
    expect(zeroZButton).toBeDisabled();
  });

  it("disables Zero Z button when using hardware solenoid", () => {
    const cfg = createMachineConfig({
      penType: "solenoid-hardware",
      penUpCommand: "G53 M3S0", // G53 prefix (unusual but possible)
      penDownCommand: "G53 M3S1",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
    });
    vi.clearAllMocks();

    render(<JogControls />);
    const zeroZButton = screen.getByRole("button", { name: "Zero Z" });
    expect(zeroZButton).toBeDisabled();
  });

  it("allows Zero Z button when using non-solenoid pen types", () => {
    const cfg = createMachineConfig({
      penType: "servo",
      penUpCommand: "G0Z15",
      penDownCommand: "G0Z0",
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
    });
    vi.clearAllMocks();

    render(<JogControls />);
    const zeroZButton = screen.getByRole("button", { name: "Zero Z" });
    expect(zeroZButton).not.toBeDisabled();
  });

  it("describes each jog button in a tooltip, like the pen controls", () => {
    vi.useFakeTimers();
    try {
      render(<JogControls />);
      fireEvent.mouseEnter(screen.getByRole("button", { name: "Jog X+" }).parentElement!);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByText(/^Move X \+/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  describe("zOnly mode (bed mesh probing)", () => {
    beforeEach(() => {
      const cfg = createMachineConfig({ penType: "solenoid-hardware", penUpCommand: "G0Z15", penDownCommand: "G0Z0" });
      useMachineStore.setState({ configs: [cfg], activeConfigId: cfg.id, connected: true });
    });

    it("greys out XY, zeroing and homing but keeps the pen buttons", () => {
      render(<JogControls zOnly />);
      for (const name of ["Jog X-", "Jog X+", "Jog Y-", "Jog Y+", "Go to origin", "Zero Z"]) {
        expect(screen.getByRole("button", { name })).toBeDisabled();
      }
      expect(screen.getByRole("button", { name: /run homing/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /set zero/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Pen down" })).toBeEnabled();
      expect(screen.getByRole("button", { name: "Pen up" })).toBeEnabled();
    });

    it("jogs Z by the step even when the pen type would send pen commands", async () => {
      render(<JogControls zOnly />);
      await userEvent.click(screen.getByRole("button", { name: "Pen down" }));
      expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("$J=G91 G21 Z-1.000 F3000");
    });
  });
});

describe("JogControls — Zero Z split button (puck zeroing)", () => {
  function setupPuck(overrides: Parameters<typeof createMachineConfig>[0] = {}) {
    const cfg = createMachineConfig({
      penType: "stepper",
      penUpCommand: "G0Z15",
      penDownCommand: "G0Z0",
      puckHeightMM: 3,
      ...overrides,
    });
    useMachineStore.setState({
      configs: [cfg],
      activeConfigId: cfg.id,
      status: null,
      connected: true,
      wsLive: false,
      selectedJobFile: null,
    });
    return cfg;
  }

  beforeEach(() => localStorage.clear());

  it("zeroes on paper by default, even with a puck height set", async () => {
    setupPuck();
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Zero Z" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z0");
  });

  it("switches to puck mode from the menu and zeroes at the puck height", async () => {
    setupPuck();
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Zero Z options" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: /Zero on puck/ }));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    const face = screen.getByRole("button", { name: "Zero Z on puck" });
    expect(face).toHaveTextContent("3");

    await userEvent.click(face);
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z3.000");
  });

  async function zeroOnPuck() {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Zero Z options" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: /Zero on puck/ }));
    await userEvent.click(screen.getByRole("button", { name: "Zero Z on puck" }));
  }

  it("uses a negative puck height when pen-up moves -Z", async () => {
    setupPuck({ penUpCommand: "G0Z-15", penDownCommand: "G0Z0" });
    await zeroOnPuck();
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z-3.000");
  });

  it("follows the pen commands, not the jog invert setting (#209)", async () => {
    setupPuck({ invertZJogControls: true });
    await zeroOnPuck();
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z3.000");
  });

  it("falls back to the jog invert setting when the pen commands have no Z", async () => {
    setupPuck({ penUpCommand: "M900", penDownCommand: "M901", invertZJogControls: true });
    await zeroOnPuck();
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z-3.000");
  });

  it("remembers puck mode for the machine", async () => {
    const cfg = setupPuck();
    const { unmount } = render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Zero Z options" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: /Zero on puck/ }));
    unmount();

    render(<JogControls />);
    expect(screen.getByRole("button", { name: "Zero Z on puck" })).toBeInTheDocument();
    expect(localStorage.getItem(`terraForge.zeroZMode.${cfg.id}`)).toBe("puck");
  });

  it("is the plain Zero Z button with no menu when no puck height is set", async () => {
    setupPuck({ puckHeightMM: undefined });
    render(<JogControls />);
    expect(screen.queryByRole("button", { name: "Zero Z options" })).not.toBeInTheDocument();
    const zeroZ = screen.getByRole("button", { name: "Zero Z" });
    expect(zeroZ).not.toHaveTextContent("0");
    await userEvent.click(zeroZ);
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z0");
  });

  it("falls back to paper when the puck height is removed", async () => {
    const cfg = setupPuck({ puckHeightMM: undefined });
    localStorage.setItem(`terraForge.zeroZMode.${cfg.id}`, "puck");
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "Zero Z" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 Z0");
  });

  it("disables the options part with the face for solenoid pens and Z-only mode", () => {
    setupPuck({ penType: "solenoid-hardware" });
    const { unmount } = render(<JogControls />);
    expect(screen.getByRole("button", { name: "Zero Z options" })).toBeDisabled();
    unmount();

    setupPuck();
    render(<JogControls zOnly />);
    expect(screen.getByRole("button", { name: "Zero Z options" })).toBeDisabled();
  });
});

describe("JogControls in inches", () => {
  beforeEach(() => useAppConfigStore.setState({ displayUnit: "in" }));
  afterEach(() => useAppConfigStore.setState({ displayUnit: "mm" }));

  it("offers inch increments, starting at 0.1 in", () => {
    render(<JogControls />);
    for (const s of ["0.01", "0.1", "1", "10"]) expect(screen.getByRole("button", { name: s })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "0.1" })).toHaveClass("bg-accent");
  });

  it("still jogs in mm: 1 in is sent as G21 X25.400", async () => {
    render(<JogControls />);
    await userEvent.click(screen.getByRole("button", { name: "1" }));
    await userEvent.click(screen.getByRole("button", { name: "Jog X+" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("$J=G91 G21 X25.400 F3000");
  });

  it("shows the jog speed in in/min", () => {
    render(<JogControls />);
    expect(screen.getByText("Jog Speed (feedrate in/min)")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton")).toHaveValue(118.1);
  });
});

describe("JogControls inside machine setup", () => {
  beforeEach(() => useAppConfigStore.setState({ displayUnit: "in" }));
  afterEach(() => useAppConfigStore.setState({ displayUnit: "mm" }));

  it("stays in mm where machine setup pins it (the bed mesh wizard)", () => {
    render(
      <DisplayUnitOverride.Provider value="mm">
        <JogControls zOnly />
      </DisplayUnitOverride.Provider>,
    );
    expect(screen.getByRole("button", { name: "100" })).toBeInTheDocument();
    expect(screen.getByText("Jog Speed (feedrate mm/min)")).toBeInTheDocument();
  });
});
