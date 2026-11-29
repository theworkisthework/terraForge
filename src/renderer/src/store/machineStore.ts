import { create } from "zustand";
import { persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type { MachineConfig, MachineStatus } from "../../../types";

export interface SelectedJobFile {
  path: string;
  /** "fs"/"sd" = FluidNC remote filesystem; "local" = host computer file */
  source: "fs" | "sd" | "local";
  name: string;
}

export interface MachineState {
  configs: MachineConfig[];
  activeConfigId: string | null;
  status: MachineStatus | null;
  connected: boolean;
  wsLive: boolean;
  selectedJobFile: SelectedJobFile | null;
  /** Firmware version string from [ESP800] probe, e.g. "FluidNC v4.0.1". Null when disconnected. */
  fwInfo: string | null;

  setConfigs: (configs: MachineConfig[]) => void;
  setActiveConfigId: (id: string | null) => void;
  setStatus: (status: MachineStatus) => void;
  setConnected: (connected: boolean) => void;
  setWsLive: (live: boolean) => void;
  setSelectedJobFile: (file: SelectedJobFile | null) => void;
  setFwInfo: (info: string | null) => void;
  activeConfig: () => MachineConfig | undefined;

  // CRUD helpers that also persist via IPC
  addConfig: (cfg: MachineConfig) => Promise<void>;
  updateConfig: (
    id: string,
    patch: Partial<Omit<MachineConfig, "id">>,
  ) => Promise<void>;
  deleteConfig: (id: string) => Promise<void>;
  reorderConfigs: (orderedIds: string[]) => Promise<void>;
  setActiveConfig: (id: string) => void;
}

export const useMachineStore = create<MachineState>()(
  persist(
    immer((set, get) => ({
      configs: [],
      activeConfigId: null,
      status: null,
      connected: false,
      wsLive: false,
      selectedJobFile: null,
      fwInfo: null,

      setConfigs: (configs) =>
        set((state) => {
          state.configs = configs;
          // Keep the active machine (restored from the last session) while it
          // still exists; otherwise fall back to the first one.
          if (!configs.some((c) => c.id === state.activeConfigId)) {
            state.activeConfigId = configs[0]?.id ?? null;
          }
        }),

      setActiveConfigId: (id) =>
        set((state) => {
          state.activeConfigId = id;
        }),

      setStatus: (status) =>
        set((state) => {
          state.status = status;
        }),

      setConnected: (connected) =>
        set((state) => {
          state.connected = connected;
          if (!connected) {
            state.wsLive = false;
            state.fwInfo = null;
          }
        }),

      setFwInfo: (info) =>
        set((state) => {
          state.fwInfo = info;
        }),

      setWsLive: (live) =>
        set((state) => {
          state.wsLive = live;
        }),

      setSelectedJobFile: (file) =>
        set((state) => {
          state.selectedJobFile = file;
        }),

      activeConfig: () => {
        const { configs, activeConfigId } = get();
        return configs.find((c) => c.id === activeConfigId);
      },

      addConfig: async (cfg) => {
        set((state) => {
          state.configs.push(cfg as MachineConfig);
        });
        await window.terraForge.config.saveMachineConfig(cfg);
      },

      updateConfig: async (id, patch) => {
        set((state) => {
          const idx = state.configs.findIndex((c) => c.id === id);
          if (idx !== -1) Object.assign(state.configs[idx], patch);
        });
        const updated = get().configs.find((c) => c.id === id);
        if (updated) await window.terraForge.config.saveMachineConfig(updated);
      },

      deleteConfig: async (id) => {
        set((state) => {
          state.configs = state.configs.filter((c) => c.id !== id);
          if (state.activeConfigId === id) {
            state.activeConfigId = state.configs[0]?.id ?? null;
          }
        });
        await window.terraForge.config.deleteMachineConfig(id);
      },

      reorderConfigs: async (orderedIds) => {
        set((state) => {
          const map = new Map(state.configs.map((c) => [c.id, c]));
          const reordered = orderedIds
            .map((id) => map.get(id))
            .filter(Boolean) as MachineConfig[];
          // preserve any configs not in orderedIds (safety)
          state.configs = [
            ...reordered,
            ...state.configs.filter((c) => !orderedIds.includes(c.id)),
          ];
        });
        await window.terraForge.fs.saveConfigs(get().configs);
      },

      setActiveConfig: (id) =>
        set((state) => {
          state.activeConfigId = id;
        }),
    })),
    {
      name: "terraforge-machine",
      // Only the choice of machine outlives the session; the configs come
      // from the main process and everything else is live connection state.
      partialize: (state) => ({ activeConfigId: state.activeConfigId }),
    },
  ),
);
