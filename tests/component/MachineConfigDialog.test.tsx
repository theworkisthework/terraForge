import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useMachineStore } from "@renderer/store/machineStore";
import { MachineConfigDialog } from "@renderer/components/MachineConfigDialog";
import { useAppConfigStore } from "@renderer/store/appConfigStore";
import { useCanvasStore } from "@renderer/store/canvasStore";
import { createMachineConfig } from "../helpers/factories";
import { DEFAULT_INK_SERVICE_STATIONS } from "../../src/types";

beforeEach(() => {
  const cfg = createMachineConfig({
    name: "Test Plotter",
    bedWidth: 300,
    bedHeight: 200,
    origin: "bottom-left",
    penType: "solenoid-hardware",
    penUpCommand: "M3S0",
    penDownCommand: "M3S1",
    connection: { type: "wifi", host: "fluidnc.local", port: 80 },
  });
  useMachineStore.setState({
    configs: [cfg],
    activeConfigId: cfg.id,
    status: null,
    connected: false,
    wsLive: false,
    selectedJobFile: null,
  });
  useAppConfigStore.setState({
    enablePerPathPasses: false,
    debugLoggingEnabled: false,
    showConsoleTimestamps: true,
    showMachineCoordinates: false,
    respectSvgColorsOnCanvas: false,
    vinylCuttingEnabled: false,
    vinylBladeOffsetMM: 0.25,
    vinylCornerAngleThresholdDeg: 10,
    vinylMicroJogMagnitudeMM: 0.02,
  });
  vi.clearAllMocks();
  // listPorts is called on mount
  (
    window.terraForge.serial.listPorts as ReturnType<typeof vi.fn>
  ).mockResolvedValue([]);
});

describe("MachineConfigDialog", () => {
  const onClose = vi.fn();

  it("renders the dialog heading", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Machines")).toBeInTheDocument();
    expect(screen.getByText("Application")).toBeInTheDocument();
  });

  it("shows application setting on Application Configuration tab", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Application"));
    expect(
      screen.getByText(
        "Enable per-path pass overrides in the Properties panel",
      ),
    ).toBeInTheDocument();
    const checkbox = screen.getByRole("checkbox", {
      name: /Enable per-path pass overrides in the Properties panel/i,
    });
    expect(checkbox).not.toBeChecked();
  });

  it("updates persisted app setting when per-path override checkbox toggled", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Application"));
    const checkbox = screen.getByRole("checkbox", {
      name: /Enable per-path pass overrides in the Properties panel/i,
    });
    await userEvent.click(checkbox);
    expect(useAppConfigStore.getState().enablePerPathPasses).toBe(true);
  });

  it("updates canvas imported-colour setting when toggled", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Application"));
    const checkbox = screen.getByRole("checkbox", {
      name: /Show imported SVG colours on canvas/i,
    });
    expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    expect(useAppConfigStore.getState().respectSvgColorsOnCanvas).toBe(true);
  });

  it("shows vinyl cutting app settings when the experimental toggle is enabled", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Application"));
    expect(screen.getAllByText("Experimental")).not.toHaveLength(0);
    const checkbox = screen.getByRole("checkbox", {
      name: /Enable vinyl cutting features/i,
    });
    expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    expect(useAppConfigStore.getState().vinylCuttingEnabled).toBe(true);
    expect(
      screen.getByText(
        "Blade offset (mm) (Distance between blade tip and its pivot)",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Corner angle threshold (degrees) (minimum angle to apply corner compensation)",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Blade rotation offset (mm) (extra movement to ensure proper blade swivel - this should be close to 0)",
      ),
    ).toBeInTheDocument();
  });

  it("saves debug logging setting when toggled", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Application"));
    const checkbox = screen.getByRole("checkbox", {
      name: /Enable debug command logging in console/i,
    });
    await userEvent.click(checkbox);
    expect(useAppConfigStore.getState().debugLoggingEnabled).toBe(true);
    expect(window.terraForge.config.saveAppConfig).toHaveBeenCalledWith({
      debugLoggingEnabled: true,
      showConsoleTimestamps: true,
    });
  });

  it("saves console timestamp setting when toggled", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Application"));
    const checkbox = screen.getByRole("checkbox", {
      name: /Show date and time on console lines/i,
    });
    expect(checkbox).toBeChecked();
    await userEvent.click(checkbox);
    expect(useAppConfigStore.getState().showConsoleTimestamps).toBe(false);
    expect(window.terraForge.config.saveAppConfig).toHaveBeenCalledWith({
      debugLoggingEnabled: false,
      showConsoleTimestamps: false,
    });
  });

  it("shows the existing config in the sidebar", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Test Plotter")).toBeInTheDocument();
  });

  it("renders General, Pen Commands, and Connection sections", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("General")).toBeInTheDocument();
    expect(screen.getByText("Pen Commands")).toBeInTheDocument();
    expect(screen.getByText("Connection")).toBeInTheDocument();
  });

  it("renders form fields for bed dimensions", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Bed width (mm)")).toBeInTheDocument();
    expect(screen.getByText("Bed height (mm)")).toBeInTheDocument();
  });

  it("calls onClose when close button clicked", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Close"));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when × button clicked", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("×"));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows Save Changes button as 'Saved' initially", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("shows + New, Copy, Del buttons", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("+ New")).toBeInTheDocument();
    expect(screen.getByText("Copy")).toBeInTheDocument();
    expect(screen.getByText("Del")).toBeInTheDocument();
  });

  it("shows Export and Import buttons", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByRole("button", { name: /Export/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Import/ })).toBeInTheDocument();
  });

  it("shows Set as Active button", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Set as Active")).toBeInTheDocument();
  });

  it("shows clickable locked banner when connected to active config", async () => {
    useMachineStore.setState({ connected: true });
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(
      screen.getByText(
        "Machine is connected - click to disconnect and edit the active profile.",
      ),
    ).toBeInTheDocument();
  });

  it("disconnects when locked banner is clicked", async () => {
    useMachineStore.setState({ connected: true });
    render(<MachineConfigDialog onClose={onClose} />);

    await userEvent.click(
      screen.getByText(
        "Machine is connected - click to disconnect and edit the active profile.",
      ),
    );

    expect(window.terraForge.fluidnc.disconnectWebSocket).toHaveBeenCalled();
    expect(useMachineStore.getState().connected).toBe(false);
  });

  it("shows pen command fields", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Pen up command")).toBeInTheDocument();
    expect(screen.getByText("Pen down command")).toBeInTheDocument();
  });

  it("shows swap and reset buttons for pen commands", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("⇕ Swap up / down")).toBeInTheDocument();
    expect(screen.getByText("↺ Reset to defaults")).toBeInTheDocument();
  });

  it("renders wifi/usb radio options", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("wifi")).toBeInTheDocument();
    expect(screen.getByText("usb")).toBeInTheDocument();
  });

  describe("bed mesh calibration", () => {
    async function openBedMesh() {
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: /configure mesh/i }));
    }

    /** A connected machine whose pen commands move Z, so calibration is possible. */
    function connectZMachine() {
      const [config] = useMachineStore.getState().configs;
      useMachineStore.setState({
        connected: true,
        configs: [{ ...config, penType: "stepper", penUpCommand: "G0Z15", penDownCommand: "G0Z0" }],
      });
    }

    it("explains that calibrating needs the machine connected", async () => {
      useMachineStore.setState({
        configs: useMachineStore.getState().configs.map((c) => ({
          ...c, penUpCommand: "G0Z15", penDownCommand: "G0Z0",
        })),
      });
      await openBedMesh();

      expect(screen.getByText(/connect to this machine to calibrate/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Calibrate…" })).toBeDisabled();
      expect(screen.getByRole("button", { name: /configure mesh/i })).toHaveAttribute("aria-expanded", "true");
    });

    it("keeps calibration closed until the wizard is opened", async () => {
      connectZMachine();
      await openBedMesh();
      expect(screen.queryByRole("dialog", { name: "Bed mesh calibration" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Jog X-" })).not.toBeInTheDocument();
    });

    it("walks from grid to origin, with pen-only controls when homing and full jog controls without end stops", async () => {
      connectZMachine();
      await openBedMesh();
      await userEvent.click(screen.getByRole("button", { name: "Calibrate…" }));

      const wizard = screen.getByRole("dialog", { name: "Bed mesh calibration" });
      expect(within(wizard).getByRole("img", { name: "Bed preview: 3 by 3 probe points" })
        .querySelectorAll("circle")).toHaveLength(9);
      const xInput = within(wizard).getByLabelText("X grid points");
      await userEvent.clear(xInput);
      await userEvent.type(xInput, "4");
      expect(within(wizard).getByRole("img", { name: "Bed preview: 4 by 3 probe points" })
        .querySelectorAll("circle")).toHaveLength(12);
      await userEvent.click(within(wizard).getByRole("button", { name: "Next" }));

      expect(within(wizard).getByRole("radiogroup", { name: "Origin method" })).toBeInTheDocument();
      expect(within(wizard).getByRole("button", { name: "Next" })).toBeDisabled();
      expect(within(wizard).queryByRole("button", { name: "Jog X-" })).not.toBeInTheDocument();

      await userEvent.click(within(wizard).getByRole("radio", { name: /home automatically/i }));
      expect(within(wizard).getByRole("button", { name: "Run Homing" })).toBeInTheDocument();
      // Pen up/down to raise it clear before Next; X/Y jogging is greyed out.
      expect(within(wizard).getByRole("button", { name: "Pen up" })).toBeEnabled();
      expect(within(wizard).getByRole("button", { name: "Jog X-" })).toBeDisabled();

      await userEvent.click(within(wizard).getByRole("radio", { name: /home manually/i }));
      // The regular jog panel, pen controls included, minus homing (no end stops).
      expect(within(wizard).getByRole("button", { name: "Jog X-" })).toBeEnabled();
      expect(within(wizard).getByRole("button", { name: "Go to origin" })).toBeInTheDocument();
      expect(within(wizard).getByRole("button", { name: "Pen up" })).toBeInTheDocument();
      expect(within(wizard).queryByRole("button", { name: /run homing/i })).not.toBeInTheDocument();

      await userEvent.click(within(wizard).getByRole("button", { name: "Set Zero" }));
      expect(window.terraForge.fluidnc.sendCommand).toHaveBeenCalledWith("G10 L20 P1 X0 Y0");
      expect(within(wizard).getByRole("button", { name: "Next" })).toBeEnabled();

      // Finished steps are buttons back to them; later steps aren't.
      expect(within(wizard).getByRole("button", { name: /step 3: probe the bed/i })).toBeDisabled();
      await userEvent.click(within(wizard).getByRole("button", { name: /step 1: choose the number of calibration points \(done\)/i }));
      expect(within(wizard).getByRole("heading", { name: "1. Choose the number of calibration points" })).toBeInTheDocument();
      expect(within(wizard).getByLabelText("X grid points")).toBeInTheDocument();
    });

    it("can't calibrate when the pen commands don't move Z", async () => {
      useMachineStore.setState({ connected: true });
      await openBedMesh();
      expect(screen.getByRole("button", { name: "Calibrate…" })).toBeDisabled();
      expect(screen.getByText(/pen-up and pen-down commands must both move Z \(e\.g\./i)).toBeInTheDocument();
    });

    it("says why calibration is unavailable when connected to a different machine", async () => {
      connectZMachine();
      const [config] = useMachineStore.getState().configs;
      const other = createMachineConfig({ name: "Other Plotter" });
      useMachineStore.setState({ configs: [config, other], activeConfigId: other.id });
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByText("Test Plotter"));
      await userEvent.click(screen.getByRole("button", { name: /configure mesh/i }));
      expect(screen.getByRole("button", { name: "Calibrate…" })).toBeDisabled();
      expect(screen.getByText(/connected to a different machine/i)).toBeInTheDocument();
    });

    it("keeps compensation disabled for a loaded mesh when pen commands have no Z moves", async () => {
      const [config] = useMachineStore.getState().configs;
      useMachineStore.setState({
        configs: [{
          ...config,
          bedMeshEnabled: true,
          bedMesh: {
            version: 1,
            name: "flat",
            xPoints: 2,
            yPoints: 2,
            widthMM: 10,
            heightMM: 10,
            points: [
              { x: 0, y: 0, z: 0 },
              { x: 10, y: 0, z: 0 },
              { x: 0, y: 10, z: 0 },
              { x: 10, y: 10, z: 0 },
            ],
            createdAt: "",
          },
        }],
      });
      await openBedMesh();

      const checkbox = screen.getByRole("checkbox", {
        name: "Enable bed mesh compensation",
      });
      expect(checkbox).toBeChecked();
      expect(checkbox).toBeDisabled();
      expect(screen.getByText("flat")).toBeInTheDocument();
    });
  });

  describe("connect button", () => {
    it("connects the active machine from the dialog", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      const connect = screen.getByRole("button", { name: "Connect" });
      expect(connect).toBeEnabled();
      await userEvent.click(connect);
      expect(window.terraForge.fluidnc.connectWebSocket).toHaveBeenCalledWith("fluidnc.local", 80, undefined);
    });

    it("can't connect with unsaved changes", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.type(screen.getByDisplayValue("Test Plotter"), " 2");
      expect(screen.getByRole("button", { name: "Connect" })).toBeDisabled();
    });

    it("can't connect a profile that isn't the active one", async () => {
      const [config] = useMachineStore.getState().configs;
      const other = createMachineConfig({ name: "Other Plotter" });
      useMachineStore.setState({ configs: [config, other], activeConfigId: other.id });
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByText("Test Plotter"));
      expect(screen.getByRole("button", { name: "Connect" })).toBeDisabled();
    });

    it("disconnects when connected", async () => {
      useMachineStore.setState({ connected: true, wsLive: true });
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: "Disconnect" }));
      expect(window.terraForge.fluidnc.disconnectWebSocket).toHaveBeenCalled();
      expect(useMachineStore.getState().connected).toBe(false);
    });
  });

  // ── Add new config ──────────────────────────────────────────────────────

  it("clicking + New shows 'New Machine' in sidebar", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("+ New"));
    expect(screen.getByDisplayValue("New Machine")).toBeInTheDocument();
  });

  // ── Delete config ───────────────────────────────────────────────────────

  it("Del button is disabled with only one config", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByText("Del")).toBeDisabled();
  });

  it("deletes a config when Del confirmed with multiple configs", async () => {
    const c1 = createMachineConfig({ name: "First" });
    const c2 = createMachineConfig({ name: "Second" });
    useMachineStore.setState({
      configs: [c1, c2],
      activeConfigId: c1.id,
    });
    render(<MachineConfigDialog onClose={onClose} />);
    // Select Second then delete
    await userEvent.click(screen.getByText("Second"));
    await userEvent.click(screen.getByText("Del"));
    // Themed confirm dialog should appear
    await screen.findByText("Delete Configuration");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(window.terraForge.config.deleteMachineConfig).toHaveBeenCalled();
  });

  // ── Duplicate ───────────────────────────────────────────────────────────

  it("duplicates a config when Copy clicked", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Copy"));
    expect(window.terraForge.config.saveMachineConfig).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Copy of Test Plotter" }),
    );
  });

  // ── Swap pen commands ───────────────────────────────────────────────────

  it("swaps pen up and down commands when Swap clicked", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    const upInput = screen.getByDisplayValue("M3S0");
    const downInput = screen.getByDisplayValue("M3S1");
    expect(upInput).toBeInTheDocument();
    expect(downInput).toBeInTheDocument();
    await userEvent.click(screen.getByText("⇕ Swap up / down"));
    expect(screen.getByDisplayValue("M3S1")).toBeInTheDocument();
    expect(screen.getByDisplayValue("M3S0")).toBeInTheDocument();
  });

  // ── Reset to defaults ───────────────────────────────────────────────────

  it("resets pen commands to defaults when Reset clicked", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    // First change one command
    const upInput = screen.getByDisplayValue("M3S0");
    await userEvent.clear(upInput);
    await userEvent.type(upInput, "CUSTOM");
    // Now reset
    await userEvent.click(screen.getByText("↺ Reset to defaults"));
    // Should be back to solenoid defaults
    expect(screen.getByDisplayValue("M3S0")).toBeInTheDocument();
    expect(screen.getByDisplayValue("M3S1")).toBeInTheDocument();
  });

  // ── Export ──────────────────────────────────────────────────────────────

  it("calls exportConfigs when Export clicked", async () => {
    (
      window.terraForge.config.exportConfigs as ReturnType<typeof vi.fn>
    ).mockResolvedValue(null);
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /Export/ }));
    expect(window.terraForge.config.exportConfigs).toHaveBeenCalled();
  });

  // ── Import ──────────────────────────────────────────────────────────────
  it("calls importConfigs when Import clicked", async () => {
    (
      window.terraForge.config.importConfigs as ReturnType<typeof vi.fn>
    ).mockResolvedValue({ added: 0, skipped: 0 });
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /Import/ }));
    expect(window.terraForge.config.importConfigs).toHaveBeenCalled();
  });

  // ── Set as Active ───────────────────────────────────────────────────────
  it("sets selected config as active", async () => {
    const c1 = createMachineConfig({ name: "First" });
    const c2 = createMachineConfig({ name: "Second" });
    useMachineStore.setState({
      configs: [c1, c2],
      activeConfigId: c1.id,
    });
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByText("Second"));
    await userEvent.click(screen.getByText("Set as Active"));
    expect(useMachineStore.getState().activeConfigId).toBe(c2.id);
  });

  it("disables Set as Active for the machine that is already active", async () => {
    const c1 = createMachineConfig({ name: "First" });
    const c2 = createMachineConfig({ name: "Second" });
    useMachineStore.setState({ configs: [c1, c2], activeConfigId: c1.id });
    render(<MachineConfigDialog onClose={onClose} />);
    const button = screen.getByText("Set as Active").closest("button")!;
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "This is already the active machine");
    await userEvent.click(screen.getByText("Second"));
    expect(button).toBeEnabled();
  });

  // ── Save changes ────────────────────────────────────────────────────────

  it("saves changes when Save Changes clicked", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    // Modify the name
    const nameInput = screen.getByDisplayValue("Test Plotter");
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Renamed");
    // Save
    const saveBtn = screen.getByText("Save Changes");
    await userEvent.click(saveBtn);
    expect(window.terraForge.config.saveMachineConfig).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Renamed" }),
    );
  });

  it("shows the puck height field only for Z-axis pens and saves it", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    expect(screen.queryByLabelText("Puck height (mm)")).not.toBeInTheDocument();

    await userEvent.selectOptions(
      screen.getByDisplayValue("Solenoid (Hardware)"),
      "stepper",
    );
    await userEvent.type(screen.getByLabelText("Puck height (mm)"), "3.5");
    await userEvent.click(screen.getByText("Save Changes"));
    expect(window.terraForge.config.saveMachineConfig).toHaveBeenCalledWith(
      expect.objectContaining({ puckHeightMM: 3.5 }),
    );
  });

  // ── Ink service stations ────────────────────────────────────────────────

  describe("ink service stations", () => {
    const tray = { id: "tray", name: "Paint Tray", type: "dip" as const, x: 150, y: 20, dwellMs: 300 };
    const rag = { id: "rag", name: "Rag", type: "wipe" as const, x: 170, y: 20, dwellMs: 100 };
    const saveMachineConfig = () => window.terraForge.config.saveMachineConfig as ReturnType<typeof vi.fn>;

    /** Gives the machine under test stations of its own. */
    function withStations() {
      const [cfg] = useMachineStore.getState().configs;
      useMachineStore.setState({ configs: [{ ...cfg, inkServiceStations: [tray, rag] }] });
    }

    async function openStationList() {
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: /Station List/ }));
    }

    it("are listed with the machine, not with the application settings", async () => {
      withStations();
      await openStationList();
      expect(screen.getByDisplayValue("Paint Tray")).toBeInTheDocument();
      expect(screen.getByDisplayValue("Rag")).toBeInTheDocument();

      await userEvent.click(screen.getByText("Application"));
      expect(screen.queryByDisplayValue("Paint Tray")).not.toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: /Show station markers on plot canvas/ })).toBeInTheDocument();
    });

    it("are the default stations for a machine that has none of its own", async () => {
      await openStationList();
      expect(screen.getByDisplayValue("Dip Black")).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "Test" })).toHaveLength(DEFAULT_INK_SERVICE_STATIONS.length);
    });

    it("are saved with the machine when Save Changes is clicked", async () => {
      withStations();
      await openStationList();
      expect(screen.getByText("Saved")).toBeDisabled();

      const name = screen.getByDisplayValue("Paint Tray");
      await userEvent.clear(name);
      await userEvent.type(name, "Blue");

      // Nothing is written until the machine is saved.
      expect(saveMachineConfig()).not.toHaveBeenCalled();
      expect(useMachineStore.getState().configs[0].inkServiceStations?.[0].name).toBe("Paint Tray");

      await userEvent.click(screen.getByText("Save Changes"));

      expect(saveMachineConfig()).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Test Plotter",
          inkServiceStations: [expect.objectContaining({ id: "tray", name: "Blue", x: 150 }), expect.objectContaining({ id: "rag" })],
        }),
      );
      expect(useMachineStore.getState().configs[0].inkServiceStations?.[0].name).toBe("Blue");
    });

    it("can be added to and removed from", async () => {
      withStations();
      await openStationList();

      await userEvent.click(screen.getByRole("button", { name: "Add Dip Station" }));
      expect(screen.getByDisplayValue("Dip 2")).toBeInTheDocument();

      await userEvent.click(screen.getAllByRole("button", { name: /^(Del|Remove|Delete)/ }).at(-1)!);
      expect(screen.queryByDisplayValue("Dip 2")).not.toBeInTheDocument();
    });

    it("stay editable while the machine is connected, and saving then writes only the stations", async () => {
      withStations();
      useMachineStore.setState({ connected: true });
      await openStationList();

      // The rest of the machine's settings are locked.
      expect(screen.getByDisplayValue("Test Plotter")).toBeDisabled();
      const name = screen.getByDisplayValue("Rag");
      expect(name).not.toBeDisabled();

      await userEvent.clear(name);
      await userEvent.type(name, "Sponge");
      await userEvent.click(screen.getByText("Save Changes"));

      const [saved] = saveMachineConfig().mock.calls.at(-1)!;
      expect(saved.inkServiceStations[1]).toMatchObject({ id: "rag", name: "Sponge" });
      expect(saved).toMatchObject({ name: "Test Plotter", bedWidth: 300, penDownCommand: "M3S1" });
    });

    it("cannot be tested on a machine that is not connected", async () => {
      withStations();
      await openStationList();
      await userEvent.click(screen.getAllByRole("button", { name: "Test" })[0]);
      expect(screen.getByText("Machine Offline")).toBeInTheDocument();
      expect(window.terraForge.fluidnc.sendCommand).not.toHaveBeenCalled();
    });
  });

  // ── Pen type change auto-populates commands ────────────────────────────

  describe("pen type change", () => {
    it("switching from solenoid to servo auto-populates servo defaults", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      // Initial solenoid commands are visible
      expect(screen.getByDisplayValue("M3S0")).toBeInTheDocument();
      // Change pen type — commands match current defaults so no confirm needed
      await userEvent.selectOptions(
        screen.getByDisplayValue("Solenoid (Hardware)"),
        "servo",
      );
      // Should auto-populate servo defaults
      expect(screen.getByDisplayValue("G0Z15")).toBeInTheDocument();
      expect(screen.getByDisplayValue("G0Z0")).toBeInTheDocument();
    });

    it("switching to stepper populates stepper defaults (G0Z15 / G0Z0)", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.selectOptions(
        screen.getByDisplayValue("Solenoid (Hardware)"),
        "stepper",
      );
      expect(screen.getByDisplayValue("G0Z15")).toBeInTheDocument();
      expect(screen.getByDisplayValue("G0Z0")).toBeInTheDocument();
    });

    it("disables machine pen-down delay input when stepper is selected", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      const delayInput = screen.getByDisplayValue("50");
      expect(delayInput).not.toBeDisabled();

      await userEvent.selectOptions(
        screen.getByDisplayValue("Solenoid (Hardware)"),
        "stepper",
      );
      expect(delayInput).toBeDisabled();

      await userEvent.selectOptions(
        screen.getByDisplayValue("Stepper"),
        "servo",
      );
      expect(screen.getByLabelText("Pen-down delay (ms)")).not.toBeDisabled();
    });

    it("switching with customised commands triggers confirm dialog", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      // Customise the pen-up command so it no longer matches the solenoid default
      const upInput = screen.getByDisplayValue("M3S0");
      await userEvent.clear(upInput);
      await userEvent.type(upInput, "CUSTOM");
      // Now change pen type — should open the themed confirm dialog
      await userEvent.selectOptions(
        screen.getByDisplayValue("Solenoid (Hardware)"),
        "servo",
      );
      await screen.findByText("Reset Pen Commands?");
      // User accepts → servo defaults applied
      await userEvent.click(screen.getByRole("button", { name: "Reset" }));
      expect(screen.getByDisplayValue("G0Z15")).toBeInTheDocument();
    });

    it("declining the confirm preserves custom commands but updates pen type label", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      // Customise pen-up command
      const upInput = screen.getByDisplayValue("M3S0");
      await userEvent.clear(upInput);
      await userEvent.type(upInput, "CUSTOM");
      // Change pen type — themed confirm dialog appears
      await userEvent.selectOptions(
        screen.getByDisplayValue("Solenoid (Hardware)"),
        "servo",
      );
      await screen.findByText("Reset Pen Commands?");
      // User declines → commands stay as custom, penType label updates
      await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.getByDisplayValue("CUSTOM")).toBeInTheDocument();
    });

    it("switching to software solenoid exposes G53 prefix toggle", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.selectOptions(
        screen.getByDisplayValue("Solenoid (Hardware)"),
        "solenoid-software",
      );
      expect(screen.getByDisplayValue("G53 G0Z1")).toBeInTheDocument();
      expect(screen.getByDisplayValue("G53 G0Z0")).toBeInTheDocument();

      const prefixToggle = screen.getByRole("checkbox", {
        name: /Use machine coordinates for pen commands/i,
      });
      await userEvent.click(prefixToggle);

      expect(screen.getByDisplayValue("G0Z1")).toBeInTheDocument();
      expect(screen.getByDisplayValue("G0Z0")).toBeInTheDocument();
    });
  });

  // ── Connection type switching ──────────────────────────────────────────────

  describe("connection type switching", () => {
    it("switching to USB hides host/port fields and shows serial port input", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      // Initial state: wifi → host field visible
      expect(screen.getByPlaceholderText("fluidnc.local")).toBeInTheDocument();
      // Switch to USB
      await userEvent.click(screen.getByRole("radio", { name: "usb" }));
      // Host field gone, serial port placeholder visible
      expect(
        screen.queryByPlaceholderText("fluidnc.local"),
      ).not.toBeInTheDocument();
      expect(screen.getByPlaceholderText("/dev/ttyUSB0")).toBeInTheDocument();
    });

    it("switching back to wifi shows host/port fields again", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      // Go to USB first
      await userEvent.click(screen.getByRole("radio", { name: "usb" }));
      expect(
        screen.queryByPlaceholderText("fluidnc.local"),
      ).not.toBeInTheDocument();
      // Back to wifi
      await userEvent.click(screen.getByRole("radio", { name: "wifi" }));
      expect(screen.getByPlaceholderText("fluidnc.local")).toBeInTheDocument();
    });

    it("editing host field updates form value", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      const hostInput = screen.getByPlaceholderText("fluidnc.local");
      await userEvent.clear(hostInput);
      await userEvent.type(hostInput, "192.168.1.100");
      expect((hostInput as HTMLInputElement).value).toBe("192.168.1.100");
    });

    it("WS port override field updates and can be cleared", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      // WS port override is the third number input in the wifi section
      // It has a placeholder equal to the HTTP port (80)
      const wsInput = screen.getByPlaceholderText("80") as HTMLInputElement;
      // Type a WS port value
      await userEvent.clear(wsInput);
      await userEvent.type(wsInput, "81");
      expect(wsInput.value).toBe("81");
      // Clearing it should leave the field empty (maps to wsPort: undefined)
      await userEvent.clear(wsInput);
      expect(wsInput.value).toBe("");
    });

    it("shows serial port dropdown when ports are available", async () => {
      (
        window.terraForge.serial.listPorts as ReturnType<typeof vi.fn>
      ).mockResolvedValue(["/dev/ttyUSB0", "/dev/ttyUSB1"]);
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      // Switch to USB
      await userEvent.click(screen.getByRole("radio", { name: "usb" }));
      // findAllByRole because Origin and Pen type selects are also comboboxes;
      // the serial port select is the last one appended after switching to USB.
      const selects = await screen.findAllByRole("combobox");
      const select = selects[selects.length - 1];
      expect(select).toBeInTheDocument();
      expect(screen.getByText("/dev/ttyUSB0")).toBeInTheDocument();
      expect(screen.getByText("/dev/ttyUSB1")).toBeInTheDocument();
    });

    it("selecting a different serial port from dropdown updates form", async () => {
      (
        window.terraForge.serial.listPorts as ReturnType<typeof vi.fn>
      ).mockResolvedValue(["/dev/ttyUSB0", "/dev/ttyUSB1"]);
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      await userEvent.click(screen.getByRole("radio", { name: "usb" }));
      const selects = await screen.findAllByRole("combobox");
      const select = selects[selects.length - 1];
      await userEvent.selectOptions(select, "/dev/ttyUSB1");
      expect((select as HTMLSelectElement).value).toBe("/dev/ttyUSB1");
    });
  });

  // ── alertInfo dialog ───────────────────────────────────────────────────────

  describe("alertInfo dialog", () => {
    it("export success shows alert with file path", async () => {
      (
        window.terraForge.config.exportConfigs as ReturnType<typeof vi.fn>
      ).mockResolvedValue("/home/user/configs.json");
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: /Export/ }));
      await screen.findByText("Configs Exported");
      expect(screen.getByText("Configs Exported")).toBeInTheDocument();
      expect(
        screen.getByText(/\/home\/user\/configs\.json/),
      ).toBeInTheDocument();
      // Dismiss
      await userEvent.click(screen.getByRole("button", { name: "OK" }));
      expect(screen.queryByText("Configs Exported")).not.toBeInTheDocument();
    });

    it("import success shows 'Import Complete' alert with counts", async () => {
      const newCfg = createMachineConfig({ name: "ImportedConfig" });
      (
        window.terraForge.config.importConfigs as ReturnType<typeof vi.fn>
      ).mockResolvedValue({ added: 2, skipped: 1 });
      (
        window.terraForge.config.getMachineConfigs as ReturnType<typeof vi.fn>
      ).mockResolvedValue([newCfg]);
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: /Import/ }));
      await screen.findByText("Import Complete");
      expect(screen.getByText("Import Complete")).toBeInTheDocument();
      expect(screen.getByText(/2 configs imported/)).toBeInTheDocument();
      expect(screen.getByText(/1 skipped/)).toBeInTheDocument();
    });

    it("import error shows 'Import Failed' alert", async () => {
      (
        window.terraForge.config.importConfigs as ReturnType<typeof vi.fn>
      ).mockRejectedValue(new Error("disk full"));
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: /Import/ }));
      await screen.findByText("Import Failed");
      expect(screen.getByText("Import Failed")).toBeInTheDocument();
    });

    it("export error shows 'Export Failed' alert", async () => {
      (
        window.terraForge.config.exportConfigs as ReturnType<typeof vi.fn>
      ).mockRejectedValue(new Error("permission denied"));
      render(<MachineConfigDialog onClose={onClose} />);
      await userEvent.click(screen.getByRole("button", { name: /Export/ }));
      await screen.findByText("Export Failed");
      expect(screen.getByText("Export Failed")).toBeInTheDocument();
    });
  });

  // ── Save new config (isNew path) ───────────────────────────────────────────

  it("+ New then Save Changes creates a new config", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    // Switch to new-config mode
    await userEvent.click(screen.getByText("+ New"));
    // The name input should have "New Machine" — rename it to make the form dirty
    const nameInput = screen.getByDisplayValue("New Machine");
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Brand New Plotter");
    // Save the new config
    await userEvent.click(screen.getByText("Save Changes"));
    expect(window.terraForge.config.saveMachineConfig).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Brand New Plotter" }),
    );
  });

  // ── Import selects first newly-added config ────────────────────────────────

  it("import with 1 added config selects the newly imported entry", async () => {
    const existing = useMachineStore.getState().configs[0];
    const newCfg = createMachineConfig({ name: "Newly Imported" });
    (
      window.terraForge.config.importConfigs as ReturnType<typeof vi.fn>
    ).mockResolvedValue({ added: 1, skipped: 0 });
    // getMachineConfigs returns [existing, newCfg]; newCfg is at index 1 = length-added
    (
      window.terraForge.config.getMachineConfigs as ReturnType<typeof vi.fn>
    ).mockResolvedValue([existing, newCfg]);
    render(<MachineConfigDialog onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /Import/ }));
    // After import, the newly imported config should appear in the list
    await screen.findByText("Newly Imported");
    expect(screen.getByText("Newly Imported")).toBeInTheDocument();
  });

  // ── Input field onChange handlers ─────────────────────────────────────────

  it("editing bed width updates form (marks dirty)", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    const bedWidthInput = screen.getByDisplayValue("300") as HTMLInputElement;
    await userEvent.clear(bedWidthInput);
    await userEvent.type(bedWidthInput, "250");
    expect(screen.getByText("Save Changes")).not.toBeDisabled();
  });

  it("editing bed height updates form (marks dirty)", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    const bedHeightInput = screen.getByDisplayValue("200") as HTMLInputElement;
    await userEvent.clear(bedHeightInput);
    await userEvent.type(bedHeightInput, "150");
    expect(screen.getByText("Save Changes")).not.toBeDisabled();
  });

  it("editing draw speed updates form (marks dirty)", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    const speedInputs = screen.getAllByDisplayValue(
      "3000",
    ) as HTMLInputElement[];
    // First speed input is Draw speed
    await userEvent.clear(speedInputs[0]);
    await userEvent.type(speedInputs[0], "4500");
    expect(screen.getByText("Save Changes")).not.toBeDisabled();
  });

  it("editing HTTP port updates form (marks dirty)", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    const portInput = screen.getByDisplayValue("80") as HTMLInputElement;
    await userEvent.clear(portInput);
    await userEvent.type(portInput, "8080");
    expect(screen.getByText("Save Changes")).not.toBeDisabled();
  });

  it("editing serial path text input (USB mode, no port list) updates form", async () => {
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    // Switch to USB mode
    await userEvent.click(screen.getByRole("radio", { name: "usb" }));
    // No ports available → text input shown
    const serialInput = screen.getByPlaceholderText(
      "/dev/ttyUSB0",
    ) as HTMLInputElement;
    await userEvent.clear(serialInput);
    await userEvent.type(serialInput, "COM5");
    expect(serialInput.value).toBe("COM5");
  });

  // ── listPorts rejection handled gracefully ─────────────────────────────────

  it("listPorts rejection is handled without crashing (portList stays empty)", async () => {
    (
      window.terraForge.serial.listPorts as ReturnType<typeof vi.fn>
    ).mockRejectedValue(new Error("port scan failed"));
    render(<MachineConfigDialog onClose={onClose} />);
    await act(async () => {});
    // Dialog should still render normally after catch sets portList=[]
    expect(screen.getByText("Machines")).toBeInTheDocument();
  });

  // ── Page position ──────────────────────────────────────────────────────

  describe("page position", () => {
    const saveMachineConfig = () => window.terraForge.config.saveMachineConfig as ReturnType<typeof vi.fn>;

    it("takes the pen's work position while connected, and saving writes it with the machine locked", async () => {
      useMachineStore.setState({
        connected: true,
        status: {
          state: "Idle",
          raw: "<Idle|MPos:-180.000,-150.000,0.000|WCO:-300.000,-200.000,0.000>",
          mpos: { x: -180, y: -150, z: 0 },
          wpos: { x: 120.004, y: 50, z: 0 },
          wco: { x: -300, y: -200, z: 0 },
        },
      });
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});

      await userEvent.click(screen.getByRole("button", { name: /Use pen position/ }));
      expect(screen.getByLabelText("Page X (mm)")).toHaveValue(120);
      expect(screen.getByLabelText("Page Y (mm)")).toHaveValue(50);

      await userEvent.click(screen.getByText("Save Changes"));
      const [saved] = saveMachineConfig().mock.calls.at(-1)!;
      expect(saved.pageOffset).toEqual({ x: 120, y: 50 });
    });

    it("can't take the pen's position without the machine connected", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      expect(screen.getByRole("button", { name: /Use pen position/ })).toBeDisabled();
    });

    it("lets a negative value be typed", async () => {
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      const x = screen.getByLabelText("Page X (mm)");
      await userEvent.clear(x);
      await userEvent.type(x, "-12.5");
      expect(x).toHaveValue(-12.5);
      await userEvent.click(screen.getByText("Save Changes"));
      const [saved] = saveMachineConfig().mock.calls.at(-1)!;
      expect(saved.pageOffset).toEqual({ x: -12.5, y: 0 });
    });

    it("says when the page shown on the canvas runs past the bed", async () => {
      useCanvasStore.setState({
        pageTemplate: { sizeId: "test-a5", landscape: false, marginMM: 10 },
        pageSizes: [{ id: "test-a5", name: "A5", widthMM: 148, heightMM: 210 }],
      });
      render(<MachineConfigDialog onClose={onClose} />);
      await act(async () => {});
      // The 300 × 200 bed is shorter than A5 portrait already.
      expect(screen.getByRole("alert")).toHaveTextContent("A5 portrait runs past the edge of the bed here.");

      useCanvasStore.setState({ pageTemplate: { sizeId: "test-a5", landscape: true, marginMM: 10 } });
      await act(async () => {});
      expect(screen.getByText("A5 landscape fits on the bed here.")).toBeInTheDocument();

      const x = screen.getByLabelText("Page X (mm)");
      await userEvent.clear(x);
      await userEvent.type(x, "100");
      expect(screen.getByRole("alert")).toHaveTextContent("A5 landscape runs past the edge of the bed here.");
    });
  });
});

