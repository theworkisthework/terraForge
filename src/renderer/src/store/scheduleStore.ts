import { create } from "zustand";
import type { ScheduledJob } from "../../../types";

/**
 * The job set to start later, as the main process holds it. The main
 * process owns the timer; this is only its mirror for the UI.
 */
interface ScheduleState {
  scheduledJob: ScheduledJob | null;
  setScheduledJob: (job: ScheduledJob | null) => void;
}

export const useScheduleStore = create<ScheduleState>()((set) => ({
  scheduledJob: null,
  setScheduledJob: (scheduledJob) => set({ scheduledJob }),
}));
