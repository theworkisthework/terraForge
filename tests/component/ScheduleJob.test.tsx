import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useMachineStore } from "@renderer/store/machineStore";
import { useTaskStore } from "@renderer/store/taskStore";
import { useCanvasStore } from "@renderer/store/canvasStore";
import { useScheduleStore } from "@renderer/store/scheduleStore";
import { JobControls } from "@renderer/components/JobControls";
import { ScheduledJobHost } from "@renderer/features/scheduling/ScheduledJobHost";
import type { ScheduledJob } from "../../src/types";

const job = (overrides: Partial<ScheduledJob> = {}): ScheduledJob => ({
  id: "scheduled-1",
  name: "art.gcode",
  remotePath: "/art.gcode",
  filesystem: "sd",
  startAt: Date.now() + 2 * 60 * 60_000,
  previewPath: "/home/me/art.gcode",
  state: "waiting",
  ...overrides,
});

beforeEach(() => {
  useMachineStore.setState({ status: null, connected: true, selectedJobFile: null });
  useCanvasStore.setState({ gcodeToolpath: null, gcodeSource: null, toolpathSelected: false });
  useTaskStore.setState({ tasks: {} });
  useScheduleStore.setState({ scheduledJob: null });
  vi.clearAllMocks();
});

describe("scheduling a job", () => {
  it("uploads a local file at once, then schedules it after the delay entered", async () => {
    useMachineStore.setState({
      selectedJobFile: { path: "/home/me/art.gcode", source: "local", name: "art.gcode" },
    });
    (window.terraForge.fluidnc.uploadFile as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    render(<JobControls />);

    await userEvent.click(screen.getByRole("button", { name: "Schedule job" }));
    await userEvent.click(screen.getAllByRole("radio")[1]);
    await userEvent.clear(screen.getByLabelText("Hours"));
    await userEvent.type(screen.getByLabelText("Hours"), "2");
    await userEvent.clear(screen.getByLabelText("Minutes"));
    await userEvent.type(screen.getByLabelText("Minutes"), "30");
    const before = Date.now();
    await userEvent.click(screen.getByRole("button", { name: "Schedule" }));

    await waitFor(() => expect(window.terraForge.scheduler.schedule).toHaveBeenCalled());
    expect(window.terraForge.fluidnc.uploadFile).toHaveBeenCalled();
    expect(window.terraForge.fluidnc.runFile).not.toHaveBeenCalled();
    const request = (window.terraForge.scheduler.schedule as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(request).toMatchObject({
      name: "art.gcode",
      remotePath: "/art.gcode",
      filesystem: "sd",
      previewPath: "/home/me/art.gcode",
    });
    expect(request.startAt - before).toBeGreaterThanOrEqual(150 * 60_000);
    expect(request.startAt - before).toBeLessThan(151 * 60_000);
  });

  it("does not schedule a job whose upload failed", async () => {
    useMachineStore.setState({
      selectedJobFile: { path: "/home/me/art.gcode", source: "local", name: "art.gcode" },
    });
    (window.terraForge.fluidnc.uploadFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("offline"));
    render(<JobControls />);
    await userEvent.click(screen.getByRole("button", { name: "Schedule job" }));
    await userEvent.click(screen.getByRole("button", { name: "Schedule" }));
    await waitFor(() =>
      expect(Object.values(useTaskStore.getState().tasks).some((t) => t.label === "Upload failed: art.gcode")).toBe(
        true,
      ),
    );
    expect(window.terraForge.scheduler.schedule).not.toHaveBeenCalled();
  });

  it("disables Schedule until a delay is entered", async () => {
    useMachineStore.setState({ selectedJobFile: { path: "/a.gcode", source: "sd", name: "a.gcode" } });
    render(<JobControls />);
    await userEvent.click(screen.getByRole("button", { name: "Schedule job" }));
    await userEvent.click(screen.getAllByRole("radio")[1]);
    await userEvent.clear(screen.getByLabelText("Hours"));
    await userEvent.clear(screen.getByLabelText("Minutes"));
    expect(screen.getByRole("button", { name: "Schedule" })).toBeDisabled();
  });

  it("shows the scheduled job in place of Start, with a way to cancel", async () => {
    useMachineStore.setState({ selectedJobFile: { path: "/a.gcode", source: "sd", name: "a.gcode" } });
    useScheduleStore.setState({ scheduledJob: job() });
    render(<JobControls />);
    expect(screen.queryByText("Start job")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Scheduled job" })).toHaveTextContent("art.gcode");
    expect(screen.getByRole("status", { name: "Scheduled job" })).toHaveTextContent(/in 2h 00m|in 1h 59m/);
    await userEvent.click(screen.getByRole("button", { name: "Cancel schedule" }));
    expect(window.terraForge.scheduler.cancel).toHaveBeenCalled();
  });
});

describe("ScheduledJobHost", () => {
  it("mirrors updates from the main process", async () => {
    let push: (j: ScheduledJob | null) => void = () => {};
    (window.terraForge.scheduler.onUpdate as ReturnType<typeof vi.fn>).mockImplementation((cb) => {
      push = cb;
      return () => {};
    });
    render(<ScheduledJobHost />);
    act(() => push(job()));
    expect(useScheduleStore.getState().scheduledJob?.name).toBe("art.gcode");
    act(() => push(null));
    expect(useScheduleStore.getState().scheduledJob).toBeNull();
  });

  it("asks before starting an overdue job, and passes on the answer", async () => {
    useScheduleStore.setState({ scheduledJob: job({ state: "overdue", startAt: Date.now() - 3600_000 }) });
    (window.terraForge.scheduler.get as ReturnType<typeof vi.fn>).mockResolvedValue(
      job({ state: "overdue", startAt: Date.now() - 3600_000 }),
    );
    render(<ScheduledJobHost />);
    expect(await screen.findByText("Scheduled Start Missed")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start now" }));
    expect(window.terraForge.scheduler.resolveOverdue).toHaveBeenCalledWith(true);
  });

  it("can decline an overdue job", async () => {
    useScheduleStore.setState({ scheduledJob: job({ state: "overdue" }) });
    (window.terraForge.scheduler.get as ReturnType<typeof vi.fn>).mockResolvedValue(job({ state: "overdue" }));
    render(<ScheduledJobHost />);
    await userEvent.click(await screen.findByRole("button", { name: "Don't start" }));
    expect(window.terraForge.scheduler.resolveOverdue).toHaveBeenCalledWith(false);
  });

  it("loads the job's own preview when it starts and the canvas has moved on", async () => {
    let started: (j: ScheduledJob) => void = () => {};
    (window.terraForge.scheduler.onStarted as ReturnType<typeof vi.fn>).mockImplementation((cb) => {
      started = cb;
      return () => {};
    });
    (window.terraForge.fluidnc.fetchFileText as ReturnType<typeof vi.fn>).mockResolvedValue("G0 X1 Y1\n");
    useCanvasStore.setState({ gcodeSource: { path: "/other.gcode", name: "other.gcode", source: "sd" } });
    render(<ScheduledJobHost />);
    act(() => started(job()));
    await waitFor(() => expect(window.terraForge.fluidnc.fetchFileText).toHaveBeenCalledWith("/art.gcode", "sdcard"));
  });
});
