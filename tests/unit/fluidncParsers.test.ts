import { describe, expect, it } from "vitest";
import {
  parseSdRemoteFiles,
  parseRemoteFiles,
} from "../../src/machine/fluidnc/parsers/fileParsers";
import { parseFirmwareProbeResponse } from "../../src/machine/fluidnc/parsers/firmwareParser";
import { createStatusParser, parseMachineStatus } from "../../src/machine/fluidnc/parsers/statusParser";

describe("FluidNC parser modules", () => {
  it("parses machine status with MPos only (WCO not present)", () => {
    const status = parseMachineStatus(
      "<Run|MPos:5.000,10.000,0.000|Ln:42,100>",
    );
    expect(status.state).toBe("Run");
    expect(status.mpos).toEqual({ x: 5, y: 10, z: 0 });
    expect(status.wpos).toEqual({ x: 5, y: 10, z: 0 }); // WPos = MPos - WCO(0,0,0)
    expect(status.lineNum).toBe(42);
    expect(status.lineTotal).toBe(100);
  });

  it("parses machine status with MPos and WCO (work offset)", () => {
    const status = parseMachineStatus(
      "<Run|MPos:-1307.137,-1473.113,0.000|FS:6001,0|WCO:30.000,30.000,0.000>",
    );
    expect(status.state).toBe("Run");
    expect(status.mpos).toEqual({ x: -1307.137, y: -1473.113, z: 0 });
    // WPos = MPos - WCO
    expect(status.wpos.x).toBeCloseTo(-1337.137, 2);
    expect(status.wpos.y).toBeCloseTo(-1503.113, 2);
    expect(status.wpos.z).toBe(0);
  });

  it("calculates WPos after work offset is applied (user set zero)", () => {
    // When user sets zero at machine position MPos:-1470,-1470,0,
    // FluidNC applies WCO such that WPos becomes 0,0,0
    const status = parseMachineStatus(
      "<Idle|MPos:-1470.000,-1470.000,0.000|FS:0,0|WCO:-1470.000,-1470.000,0.000>",
    );
    expect(status.mpos).toEqual({ x: -1470, y: -1470, z: 0 });
    // WPos = MPos - WCO = (-1470) - (-1470) = 0
    expect(status.wpos).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("reads feed and spindle speed from FS:, leaving them unset without it", () => {
    const withFs = parseMachineStatus("<Run|MPos:0.000,0.000,0.000|FS:3000,1>");
    expect(withFs.feedRate).toBe(3000);
    expect(withFs.spindleSpeed).toBe(1);
    const withoutFs = parseMachineStatus("<Idle|MPos:0.000,0.000,0.000|F:0>");
    expect(withoutFs.feedRate).toBeUndefined();
    expect(withoutFs.spindleSpeed).toBeUndefined();
  });

  it("parses firmware probe response", () => {
    const result = parseFirmwareProbeResponse(
      "FW version: FluidNC v4.0.1 # webcommunication: Sync: 80 # ...",
    );
    expect(result).toEqual({
      raw: "FW version: FluidNC v4.0.1 # webcommunication: Sync: 80 # ...",
      version: "4.0.1",
      major: 4,
      wsPort: 80,
    });
  });

  it("parses normal remote file lists", () => {
    const files = parseRemoteFiles("/jobs", {
      files: [
        { name: "test.gcode", size: 1234 },
        { name: "subdir", size: 0, dir: true },
      ],
    });
    expect(files).toEqual([
      {
        name: "test.gcode",
        path: "/jobs/test.gcode",
        size: 1234,
        isDirectory: false,
      },
      {
        name: "subdir",
        path: "/jobs/subdir",
        size: 0,
        isDirectory: true,
      },
    ]);
  });

  it("parses sd remote file lists and directory markers", () => {
    const files = parseSdRemoteFiles("/", {
      status: "ok",
      files: [
        { name: "job.gcode", size: "5678" },
        { name: "dir", size: "-1" },
      ],
    });
    expect(files).toEqual([
      {
        name: "job.gcode",
        path: "/job.gcode",
        size: 5678,
        isDirectory: false,
      },
      {
        name: "dir",
        path: "/dir",
        size: -1,
        isDirectory: true,
      },
    ]);
  });

  it("throws when sd response reports a card error", () => {
    expect(() =>
      parseSdRemoteFiles("/", { status: "SD CARD READER FAILED" }),
    ).toThrow(/SD card/);
  });
});

describe("createStatusParser", () => {
  // FluidNC sends WCO only every 10–30 reports. Reported bug: with the work
  // origin at MPos -20,-20, going to X0 Y0 read as X-20 Y-20 on most reports,
  // because a report without WCO fell back to MPos.
  it("keeps using the last WCO for reports that carry none", () => {
    const parse = createStatusParser();
    expect(parse("<Idle|MPos:-15.000,-15.000,3.000|FS:0,0|WCO:-20.000,-20.000,0.000>").wpos).toEqual({
      x: 5,
      y: 5,
      z: 3,
    });
    expect(parse("<Idle|MPos:-20.000,-20.000,3.000|FS:0,0>").wpos).toEqual({ x: 0, y: 0, z: 3 });
  });

  it("follows a new WCO, as after Set Zero", () => {
    const parse = createStatusParser();
    parse("<Idle|MPos:0.000,0.000,0.000|WCO:-20.000,-20.000,0.000>");
    parse("<Idle|MPos:10.000,10.000,0.000|WCO:10.000,10.000,0.000>");
    expect(parse("<Idle|MPos:12.000,10.000,0.000>").wpos).toEqual({ x: 2, y: 0, z: 0 });
  });

  it("falls back to MPos until a WCO has been seen", () => {
    expect(createStatusParser()("<Idle|MPos:1.000,2.000,3.000>").wpos).toEqual({ x: 1, y: 2, z: 3 });
  });

  it("gives the work offset once one is known", () => {
    const parse = createStatusParser();
    expect(parse("<Idle|MPos:1.000,2.000,3.000>").wco).toBeUndefined();
    expect(parse("<Idle|MPos:1.000,2.000,3.000|WCO:-20.000,-10.000,0.000>").wco).toEqual({ x: -20, y: -10, z: 0 });
    expect(parse("<Idle|MPos:4.000,2.000,3.000>").wco).toEqual({ x: -20, y: -10, z: 0 });
  });

  it("works the work offset out from WPos alongside MPos", () => {
    expect(parseMachineStatus("<Idle|MPos:10.000,20.000,0.000|WPos:4.000,5.000,0.000>").wco).toEqual({
      x: 6,
      y: 15,
      z: 0,
    });
  });
});

