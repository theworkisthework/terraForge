import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatStartTime,
  nextOccurrence,
  parseTimeOfDay,
} from "../../src/renderer/src/features/scheduling/scheduleTime";

const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo - 1, d, h, mi).getTime();

describe("nextOccurrence", () => {
  it("is today when the time is still ahead", () => {
    expect(nextOccurrence(14, 30, at(2026, 11, 29, 9, 0))).toBe(at(2026, 11, 29, 14, 30));
  });

  it("is tomorrow when the time has passed today, or is now", () => {
    expect(nextOccurrence(8, 0, at(2026, 11, 29, 9, 0))).toBe(at(2026, 11, 30, 8, 0));
    expect(nextOccurrence(9, 0, at(2026, 11, 29, 9, 0))).toBe(at(2026, 11, 30, 9, 0));
  });

  it("rolls over the end of a month", () => {
    expect(nextOccurrence(1, 0, at(2026, 11, 30, 23, 0))).toBe(at(2026, 12, 1, 1, 0));
  });
});

describe("parseTimeOfDay", () => {
  it("reads a time input's value", () => {
    expect(parseTimeOfDay("14:30")).toEqual({ hours: 14, minutes: 30 });
    expect(parseTimeOfDay("07:05:00")).toEqual({ hours: 7, minutes: 5 });
  });

  it("is null for an incomplete or impossible time", () => {
    expect(parseTimeOfDay("")).toBeNull();
    expect(parseTimeOfDay("24:00")).toBeNull();
    expect(parseTimeOfDay("12:60")).toBeNull();
  });
});

describe("formatCountdown", () => {
  it("shows the two largest units", () => {
    expect(formatCountdown(45_000)).toBe("45s");
    expect(formatCountdown(12 * 60_000 + 5_000)).toBe("12m 05s");
    expect(formatCountdown(65 * 60_000)).toBe("1h 05m");
    expect(formatCountdown(51 * 3600_000)).toBe("2d 3h");
  });

  it("never shows a negative time", () => {
    expect(formatCountdown(-5000)).toBe("0s");
  });
});

describe("formatStartTime", () => {
  it("names tomorrow, and the date beyond that", () => {
    const now = at(2026, 11, 29, 20, 0);
    expect(formatStartTime(at(2026, 11, 29, 22, 0), now)).not.toMatch(/tomorrow/);
    expect(formatStartTime(at(2026, 11, 30, 6, 0), now)).toMatch(/^tomorrow /);
    expect(formatStartTime(at(2026, 12, 2, 6, 0), now)).not.toMatch(/tomorrow/);
    expect(formatStartTime(at(2026, 12, 2, 6, 0), now).length).toBeGreaterThan(
      formatStartTime(at(2026, 11, 29, 22, 0), now).length,
    );
  });
});
