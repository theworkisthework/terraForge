import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useConsoleStore } from "@renderer/store/consoleStore";
import { useMachineStore } from "@renderer/store/machineStore";
import { useAppConfigStore } from "@renderer/store/appConfigStore";
import { ConsolePanel } from "@renderer/components/ConsolePanel";

beforeEach(() => {
  useConsoleStore.setState({ lines: [], firstLineSeq: 0 });
  useAppConfigStore.setState({
    showMachineCoordinates: false,
    showConsoleTimestamps: false,
    consoleBufferLines: 500,
  });
  useMachineStore.setState({
    configs: [],
    activeConfigId: null,
    status: null,
    connected: false,
    wsLive: false,
    selectedJobFile: null,
  });
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ConsolePanel", () => {
  it("renders the Console heading", () => {
    render(<ConsolePanel />);
    expect(screen.getByText("Console")).toBeInTheDocument();
  });

  it("shows console lines from the store", () => {
    useConsoleStore.setState({ lines: ["hello world", "line two"] });
    render(<ConsolePanel />);
    expect(screen.getByText("hello world")).toBeInTheDocument();
    expect(screen.getByText("line two")).toBeInTheDocument();
  });

  it("clears lines when Clear button clicked", async () => {
    useConsoleStore.setState({ lines: ["a line"] });
    render(<ConsolePanel />);
    await userEvent.click(screen.getByText("Clear"));
    expect(useConsoleStore.getState().lines).toEqual([]);
  });

  it("disables command input when not connected", () => {
    render(<ConsolePanel />);
    const input = screen.getByPlaceholderText("Not connected");
    expect(input).toBeDisabled();
  });

  it("enables command input when connected", () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    const input = screen.getByPlaceholderText("Send command…");
    expect(input).not.toBeDisabled();
  });

  it("shows machine state badge when status is present", () => {
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "<Idle|MPos:0,0,0>",
        state: "Idle",
        mpos: { x: 0, y: 0, z: 0 },
        wpos: { x: 0, y: 0, z: 0 },
      },
    });
    render(<ConsolePanel />);
    expect(screen.getByText("Idle")).toBeInTheDocument();
  });

  it("keeps the Run badge visible through a brief Idle blip", () => {
    vi.useFakeTimers();
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "<Run|MPos:0,0,0>",
        state: "Run",
        mpos: { x: 0, y: 0, z: 0 },
        wpos: { x: 0, y: 0, z: 0 },
      },
    });

    render(<ConsolePanel />);
    expect(screen.getByText("Run")).toBeInTheDocument();

    act(() => {
      useMachineStore.setState({
        status: {
          raw: "<Idle|MPos:0,0,0>",
          state: "Idle",
          mpos: { x: 0, y: 0, z: 0 },
          wpos: { x: 0, y: 0, z: 0 },
        },
      });
    });

    expect(screen.getByText("Run")).toBeInTheDocument();
    expect(screen.queryByText("Idle")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByText("Run")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByText("Idle")).toBeInTheDocument();
  });

  it("shows alarm button when state is Alarm", () => {
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "<Alarm|MPos:0,0,0>",
        state: "Alarm",
        mpos: { x: 0, y: 0, z: 0 },
        wpos: { x: 0, y: 0, z: 0 },
      },
    });
    render(<ConsolePanel />);
    expect(screen.getByText(/ALARM/)).toBeInTheDocument();
  });

  it("shows position coordinates when status present", () => {
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "",
        state: "Idle",
        mpos: { x: 10, y: 20, z: 0 },
        wpos: { x: 10.5, y: 20.5, z: 0 },
      },
    });
    render(<ConsolePanel />);
    expect(screen.getByText(/X:10\.50/)).toBeInTheDocument();
    expect(screen.queryByText(/Local:/)).not.toBeInTheDocument();
  });

  it("shows Local and Machine labels when both coordinate sets are displayed", () => {
    useAppConfigStore.setState({ showMachineCoordinates: true });
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "",
        state: "Idle",
        mpos: { x: 100, y: 200, z: 0 },
        wpos: { x: 10.5, y: 20.5, z: 0 },
      },
    });

    render(<ConsolePanel />);
    expect(
      screen.getByText(/Local: X:10\.50 Y:20\.50 Z:0\.00/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/\[Machine: X:100\.00 Y:200\.00 Z:0\.00\]/),
    ).toBeInTheDocument();
  });

  it("shows Restart FW button when connected", () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    expect(screen.getByText(/Restart FW/)).toBeInTheDocument();
  });

  it("hides Restart FW button when disconnected", () => {
    useMachineStore.setState({ connected: false });
    render(<ConsolePanel />);
    expect(screen.queryByText(/Restart FW/)).not.toBeInTheDocument();
  });

  it("keeps e-stop visible but disabled when disconnected", () => {
    render(<ConsolePanel />);
    expect(screen.getByRole("button", { name: /e-stop/i })).toBeDisabled();
  });

  it("sends Feed Hold immediately when e-stop clicked", async () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    await userEvent.click(screen.getByRole("button", { name: /e-stop/i }));
    expect(window.terraForge.fluidnc.pauseJob).toHaveBeenCalledTimes(1);
  });

  it("does not send Feed Hold on e-stop when the machine is idle", async () => {
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "<Idle>",
        state: "Idle",
        mpos: { x: 0, y: 0, z: 0 },
        wpos: { x: 0, y: 0, z: 0 },
      },
    });
    render(<ConsolePanel />);
    await userEvent.click(screen.getByRole("button", { name: /e-stop/i }));
    expect(window.terraForge.fluidnc.pauseJob).not.toHaveBeenCalled();
  });

  // ── Auto-scroll ─────────────────────────────────────────────────────────

  it("auto-scrolls when new lines are added", async () => {
    useConsoleStore.setState({ lines: ["line 1"] });
    const { rerender } = render(<ConsolePanel />);
    await act(async () => {
      useConsoleStore.setState({ lines: ["line 1", "line 2"] });
      rerender(<ConsolePanel />);
    });
    // scrollIntoView is stubbed in setup.ts — just verify no crash
    expect(screen.getByText("line 2")).toBeInTheDocument();
  });

  // ── Command send ────────────────────────────────────────────────────────

  it("sends command when Enter pressed and appends to console", async () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    const input = screen.getByPlaceholderText("Send command…");
    await userEvent.type(input, "G0 X10{Enter}");
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "G0 X10",
    );
    expect(useConsoleStore.getState().lines.some((l) => l.endsWith("> G0 X10"))).toBe(true);
  });

  it("sends command when Send button clicked", async () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    const input = screen.getByPlaceholderText("Send command…");
    await userEvent.type(input, "$H");
    await userEvent.click(screen.getByText("Send"));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("$H");
  });

  it("does not send empty command", async () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    const input = screen.getByPlaceholderText("Send command…");
    await userEvent.type(input, "{Enter}");
    expect(window.terraForge.fluidnc.sendCommand).not.toHaveBeenCalled();
  });

  // ── Alarm unlock ────────────────────────────────────────────────────────

  it("sends $X when alarm button clicked", async () => {
    useMachineStore.setState({
      connected: true,
      status: {
        raw: "<Alarm|MPos:0,0,0>",
        state: "Alarm",
        mpos: { x: 0, y: 0, z: 0 },
        wpos: { x: 0, y: 0, z: 0 },
      },
    });
    render(<ConsolePanel />);
    await userEvent.click(screen.getByText(/ALARM/));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("$X");
  });

  // ── Restart FW ──────────────────────────────────────────────────────────

  it("sends [ESP444]RESTART and disconnects when Restart FW confirmed", async () => {
    useMachineStore.setState({ connected: true });
    render(<ConsolePanel />);
    await userEvent.click(screen.getByText(/Restart FW/));
    // Themed confirm dialog should appear
    await screen.findByRole("dialog");
    await userEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith(
      "[ESP444]RESTART",
    );
    expect(window.terraForge.fluidnc.disconnectWebSocket).toHaveBeenCalled();
  });

  describe("copy and export", () => {
    let writeText: ReturnType<typeof vi.fn>;
    beforeEach(() => {
      writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText },
        configurable: true,
      });
    });

    it("disables Copy and Export while the console is empty", () => {
      render(<ConsolePanel />);
      expect(screen.getByRole("button", { name: "Copy console" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Export console" })).toBeDisabled();
    });

    it("copies the whole buffer to the clipboard", async () => {
      useConsoleStore.setState({ lines: ["ok", "> $I"] });
      render(<ConsolePanel />);
      fireEvent.click(screen.getByRole("button", { name: "Copy console" }));
      await waitFor(() => expect(writeText).toHaveBeenCalledWith("ok\n> $I\n"));
    });

    it("reports a clipboard failure in the console", async () => {
      writeText.mockRejectedValue(new Error("denied"));
      useConsoleStore.setState({ lines: ["ok"] });
      render(<ConsolePanel />);
      fireEvent.click(screen.getByRole("button", { name: "Copy console" }));
      await waitFor(() =>
        expect(useConsoleStore.getState().lines.at(-1)).toMatch(/Could not copy.*denied/),
      );
    });

    it("saves the buffer to the file picked, named by date", async () => {
      vi.mocked(window.terraForge.fs.saveFileDialog).mockResolvedValueOnce("/tmp/log.txt");
      useConsoleStore.setState({ lines: ["ok"] });
      render(<ConsolePanel />);
      fireEvent.click(screen.getByRole("button", { name: "Export console" }));
      await waitFor(() =>
        expect(window.terraForge.fs.writeFile).toHaveBeenCalledWith("/tmp/log.txt", "ok\n"),
      );
      expect(window.terraForge.fs.saveFileDialog).toHaveBeenCalledWith(
        expect.stringMatching(/^terraforge-console-\d{4}-\d{2}-\d{2}-\d{6}\.txt$/),
      );
      expect(useConsoleStore.getState().lines.at(-1)).toMatch(/saved to \/tmp\/log\.txt/);
    });

    it("writes nothing when the save dialog is cancelled", async () => {
      useConsoleStore.setState({ lines: ["ok"] });
      render(<ConsolePanel />);
      fireEvent.click(screen.getByRole("button", { name: "Export console" }));
      await waitFor(() => expect(window.terraForge.fs.saveFileDialog).toHaveBeenCalled());
      expect(window.terraForge.fs.writeFile).not.toHaveBeenCalled();
    });
  });

  describe("following output", () => {
    /** jsdom has no layout; give the log a fixed geometry. */
    function sizeLog(log: HTMLElement, scrollHeight: number) {
      Object.defineProperty(log, "clientHeight", { value: 100, configurable: true });
      Object.defineProperty(log, "scrollHeight", { value: scrollHeight, configurable: true });
    }

    it("stays put when scrolled up, and Jump to latest resumes following", () => {
      useConsoleStore.setState({ lines: ["a", "b"] });
      render(<ConsolePanel />);
      const log = screen.getByRole("log");
      sizeLog(log, 1000);

      expect(screen.queryByText("Jump to latest")).not.toBeInTheDocument();
      log.scrollTop = 200;
      fireEvent.scroll(log);
      expect(screen.getByText("Jump to latest")).toBeInTheDocument();

      act(() => useConsoleStore.getState().appendLine("c"));
      expect(log.scrollTop).toBe(200);

      fireEvent.click(screen.getByText("Jump to latest"));
      expect(log.scrollTop).toBe(1000);
      expect(screen.queryByText("Jump to latest")).not.toBeInTheDocument();
    });

    it("follows new output while at the bottom", () => {
      useConsoleStore.setState({ lines: ["a"] });
      render(<ConsolePanel />);
      const log = screen.getByRole("log");
      sizeLog(log, 1000);
      act(() => useConsoleStore.getState().appendLine("b"));
      expect(log.scrollTop).toBe(1000);
    });

    it("keeps a line's DOM node when older lines drop off", () => {
      useAppConfigStore.setState({ consoleBufferLines: 2 });
      useConsoleStore.setState({ lines: [], firstLineSeq: 0 });
      act(() => {
        useConsoleStore.getState().appendLine("a");
        useConsoleStore.getState().appendLine("b");
      });
      render(<ConsolePanel />);
      const rowB = screen.getByText("b");
      act(() => useConsoleStore.getState().appendLine("c"));
      expect(screen.queryByText("a")).not.toBeInTheDocument();
      expect(screen.getByText("b")).toBe(rowB);
    });
  });

  // Job controls are rendered in the left panel by App layout.
});
