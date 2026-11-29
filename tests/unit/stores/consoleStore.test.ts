import { describe, it, expect, beforeEach } from "vitest";
import {
  consoleExportFileName,
  consoleText,
  useConsoleStore,
} from "../../../src/renderer/src/store/consoleStore";
import {
  CONSOLE_BUFFER_LINES_DEFAULT,
  CONSOLE_BUFFER_LINES_MAX,
  CONSOLE_BUFFER_LINES_MIN,
  useAppConfigStore,
} from "../../../src/renderer/src/store/appConfigStore";

beforeEach(() => {
  useConsoleStore.setState({ lines: [], firstLineSeq: 0 });
  useAppConfigStore.setState({
    showConsoleTimestamps: false,
    consoleBufferLines: CONSOLE_BUFFER_LINES_DEFAULT,
  });
});

describe("consoleStore", () => {
  it("starts empty", () => {
    expect(useConsoleStore.getState().lines).toEqual([]);
  });

  it("appends a line", () => {
    useConsoleStore.getState().appendLine("hello");
    expect(useConsoleStore.getState().lines).toEqual(["hello"]);
  });

  it("caps lines at the configured buffer size and drops oldest", () => {
    useAppConfigStore.setState({ consoleBufferLines: 3 });
    const store = useConsoleStore.getState();
    store.appendLine("a");
    store.appendLine("b");
    store.appendLine("c");
    store.appendLine("d");
    const { lines, firstLineSeq } = useConsoleStore.getState();
    expect(lines).toEqual(["b", "c", "d"]); // "a" was dropped
    expect(firstLineSeq).toBe(1);
  });

  it("trims at once when the buffer size is lowered", () => {
    const store = useConsoleStore.getState();
    for (const l of ["a", "b", "c", "d", "e"]) store.appendLine(l);
    useAppConfigStore.setState({ consoleBufferLines: 2 });
    const { lines, firstLineSeq } = useConsoleStore.getState();
    expect(lines).toEqual(["d", "e"]);
    expect(firstLineSeq).toBe(3);
  });

  it("clears all lines and advances the sequence past them", () => {
    useConsoleStore.getState().appendLine("one");
    useConsoleStore.getState().appendLine("two");
    useConsoleStore.getState().clear();
    expect(useConsoleStore.getState().lines).toEqual([]);
    expect(useConsoleStore.getState().firstLineSeq).toBe(2);
  });

  it("gives the buffer as text, one line each", () => {
    expect(consoleText()).toBe("");
    useConsoleStore.getState().appendLine("ok");
    useConsoleStore.getState().appendLine("> $I");
    expect(consoleText()).toBe("ok\n> $I\n");
  });

  it("names exports by local date and time", () => {
    expect(consoleExportFileName(new Date(2026, 10, 9, 8, 5, 3))).toBe(
      "terraforge-console-2026-11-09-080503.txt",
    );
  });
});

describe("setConsoleBufferLines", () => {
  it("clamps to the allowed range and rounds", () => {
    const { setConsoleBufferLines } = useAppConfigStore.getState();
    setConsoleBufferLines(5);
    expect(useAppConfigStore.getState().consoleBufferLines).toBe(CONSOLE_BUFFER_LINES_MIN);
    setConsoleBufferLines(1e9);
    expect(useAppConfigStore.getState().consoleBufferLines).toBe(CONSOLE_BUFFER_LINES_MAX);
    setConsoleBufferLines(1234.6);
    expect(useAppConfigStore.getState().consoleBufferLines).toBe(1235);
    setConsoleBufferLines(Number.NaN);
    expect(useAppConfigStore.getState().consoleBufferLines).toBe(CONSOLE_BUFFER_LINES_DEFAULT);
  });
});
