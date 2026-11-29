import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { useAppConfigStore } from "./appConfigStore";

function formatConsoleTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

interface ConsoleState {
  lines: string[];
  /**
   * How many lines have ever left the front of the buffer (dropped or
   * cleared). `firstLineSeq + i` identifies `lines[i]` for as long as it is
   * shown, so the log can key rows by it: when the oldest line drops off, the
   * other rows keep their DOM nodes, and a text selection in them survives.
   */
  firstLineSeq: number;
  appendLine: (line: string) => void;
  clear: () => void;
}

export const useConsoleStore = create<ConsoleState>()(
  immer((set) => ({
    lines: [],
    firstLineSeq: 0,

    appendLine: (line) =>
      set((state) => {
        const { showConsoleTimestamps, consoleBufferLines } =
          useAppConfigStore.getState();
        state.lines.push(
          showConsoleTimestamps
            ? `[${formatConsoleTimestamp(new Date())}] ${line}`
            : line,
        );
        dropOldest(state, consoleBufferLines);
      }),

    clear: () =>
      set((state) => {
        state.firstLineSeq += state.lines.length;
        state.lines = [];
      }),
  })),
);

function dropOldest(state: ConsoleState, limit: number): void {
  const excess = state.lines.length - limit;
  if (excess <= 0) return;
  state.lines.splice(0, excess);
  state.firstLineSeq += excess;
}

// Shrinking the buffer takes effect at once, not on the next line.
useAppConfigStore.subscribe((config, previous) => {
  if (config.consoleBufferLines === previous.consoleBufferLines) return;
  if (useConsoleStore.getState().lines.length <= config.consoleBufferLines) return;
  useConsoleStore.setState((state) => {
    dropOldest(state, config.consoleBufferLines);
  });
});

/** The buffer as plain text, one console line per line. */
export function consoleText(): string {
  const { lines } = useConsoleStore.getState();
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}

/** e.g. "terraforge-console-2026-11-29-143005.txt" */
export function consoleExportFileName(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `terraforge-console-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.txt`;
}
