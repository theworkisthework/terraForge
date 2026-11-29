import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  FluidNCClient,
  ConnectSupersededError,
  encodeRemotePath,
  JobInProgressError,
} from "../../src/machine/fluidnc";
import { LISTING_PAUSED_DURING_JOB, type MachineStatus } from "../../src/types";

// ── Mock WebSocket from "ws" ──────────────────────────────────────────────────
// vi.hoisted creates a value accessible in vi.mock factories (they're both
// hoisted before static imports by Vitest).

const wsCapture = vi.hoisted(() => ({
  instances: [] as Array<{
    url: string;
    readyState: number;
    send: ReturnType<typeof vi.fn>;
    terminate: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
    emit: (event: string, ...args: unknown[]) => boolean;
    on: (event: string, listener: (...args: unknown[]) => void) => void;
  }>,
}));

vi.mock("ws", () => {
  // EventEmitter must be required inside the factory (hoisted context)

  const { EventEmitter } = require("events");

  class MockWebSocket extends EventEmitter {
    static OPEN = 1;
    static CONNECTING = 0;
    readyState = 0;
    url: string;
    send = vi.fn((_data: unknown, cb?: (err?: Error) => void) => cb?.());
    terminate = vi.fn();
    close = vi.fn();
    constructor(url: string) {
      super();
      this.url = url;
      wsCapture.instances.push(
        this as unknown as (typeof wsCapture.instances)[0],
      );
    }
  }

  return { WebSocket: MockWebSocket };
});

// ── Mock global fetch ─────────────────────────────────────────────────────────

const mockFetch = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockReset();
  // Clear WS instance registry between tests
  wsCapture.instances.length = 0;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Helper: create a mock Response */
function mockResponse(body: string | object, status = 200): Response {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
    json: async () => (typeof body === "string" ? JSON.parse(body) : body),
    headers: new Headers(),
  } as unknown as Response;
}

describe("FluidNCClient", () => {
  let client: FluidNCClient;

  beforeEach(() => {
    client = new FluidNCClient();
    client.setHost("192.168.1.100", 80);
  });

  // ── getStatus ───────────────────────────────────────────────────────────

  it("parses status from /state endpoint", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse("<Idle|MPos:10.000,20.000,0.000>"),
    );
    const status = await client.getStatus();
    expect(status.state).toBe("Idle");
    expect(status.mpos).toEqual({ x: 10, y: 20, z: 0 });
    expect(mockFetch).toHaveBeenCalledWith(
      "http://192.168.1.100:80/state",
      expect.objectContaining({ method: "GET" }),
    );
  });

  // ── sendCommand ─────────────────────────────────────────────────────────

  it("sends command via GET commandText for fw 4.x (default)", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    const result = await client.sendCommand("G0 X10");
    expect(result).toBe("ok");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/command?commandText="),
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("falls back to GET plain query when commandText query fails", async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse("", 404))
      .mockResolvedValueOnce(mockResponse("ok"));

    const result = await client.sendCommand("G10 L20 P1 X0 Y0");
    expect(result).toBe("ok");
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[0][0]).toEqual(
      expect.stringContaining("/command?commandText="),
    );
    expect(mockFetch.mock.calls[1][0]).toEqual(
      expect.stringContaining("/command?plain="),
    );
  });

  it("passes on a status report found in a command reply", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse("<Idle|MPos:0.000,0.000,20.000|FS:0,0|Ov:100,100,100>\n"),
    );
    const onStatus = vi.fn();
    client.on("status", onStatus);
    await client.sendCommand("?");
    expect(onStatus).toHaveBeenCalledTimes(1);
    expect(onStatus.mock.calls[0][0]).toMatchObject({
      state: "Idle",
      mpos: { x: 0, y: 0, z: 20 },
    });
  });

  it("emits no status for a reply without a status report", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("[MSG:Homed:XY]\nok\n"));
    const onStatus = vi.fn();
    client.on("status", onStatus);
    await client.sendCommand("$H");
    expect(onStatus).not.toHaveBeenCalled();
  });

  it("does not resend via plain query when commandText times out", async () => {
    const timeout = new DOMException("The operation timed out", "TimeoutError");
    mockFetch.mockRejectedValueOnce(timeout);

    await expect(client.sendCommand("$H")).rejects.toBe(timeout);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  // ── listFiles ───────────────────────────────────────────────────────────

  it("parses file listing from /files endpoint", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({
        files: [
          { name: "test.gcode", size: 1234 },
          { name: "subdir", size: 0, dir: true },
        ],
        path: "/",
      }),
    );
    const files = await client.listFiles("/");
    expect(files).toHaveLength(2);
    expect(files[0].name).toBe("test.gcode");
    expect(files[0].size).toBe(1234);
    expect(files[0].isDirectory).toBe(false);
    expect(files[1].name).toBe("subdir");
    expect(files[1].isDirectory).toBe(true);
  });

  it("handles empty file list", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse({ files: [], path: "/" }));
    const files = await client.listFiles("/");
    expect(files).toEqual([]);
  });

  // ── listSDFiles ─────────────────────────────────────────────────────────

  it("parses SD file listing from /upload endpoint", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({
        files: [{ name: "job.gcode", size: "5678" }],
        path: "/",
        status: "ok",
      }),
    );
    const files = await client.listSDFiles("/");
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("job.gcode");
  });

  // ── runFile ─────────────────────────────────────────────────────────────

  it("sends $SD/Run command for sd filesystem", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.runFile("/job.gcode", "sd");
    const url = decodeURIComponent(mockFetch.mock.calls[0][0] as string);
    expect(url).toContain("$SD/Run=/job.gcode");
  });

  it("sends $LocalFS/Run command for fs filesystem", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.runFile("/job.gcode", "fs");
    const url = decodeURIComponent(mockFetch.mock.calls[0][0] as string);
    expect(url).toContain("$LocalFS/Run=/job.gcode");
  });

  it("sends Run over the WebSocket on 4.x when WS is open", async () => {
    const mockWs = { readyState: 1, send: vi.fn() };
    (client as any).ws = mockWs;
    (client as any).fwMajor = 4;
    await client.runFile("/job.gcode", "sd");
    expect(mockWs.send).toHaveBeenCalledWith("$SD/Run=/job.gcode\n");
    expect(mockFetch).not.toHaveBeenCalled();
    (client as any).ws = null;
  });

  it("sends Run over HTTP on 3.x even when WS is open", async () => {
    const mockWs = { readyState: 1, send: vi.fn() };
    (client as any).ws = mockWs;
    (client as any).fwMajor = 3;
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.runFile("/job.gcode", "sd");
    expect(mockWs.send).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    (client as any).ws = null;
  });

  it("treats a timed-out HTTP Run as started without resending it", async () => {
    mockFetch.mockRejectedValueOnce(
      new DOMException("The operation timed out", "TimeoutError"),
    );
    await expect(client.runFile("/job.gcode", "sd")).resolves.toBeUndefined();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("still rejects a Run the controller refuses", async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse("", 500))
      .mockResolvedValueOnce(mockResponse("", 500));
    await expect(client.runFile("/job.gcode", "sd")).rejects.toThrow(
      "HTTP 500",
    );
  });

  // ── Error handling ──────────────────────────────────────────────────────

  it("throws on HTTP error from getStatus", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    await expect(client.getStatus()).rejects.toThrow("HTTP 500");
  });

  it("throws on HTTP error from sendCommand", async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse("", 404))
      .mockResolvedValueOnce(mockResponse("", 404));
    await expect(client.sendCommand("test")).rejects.toThrow("HTTP 404");
  });

  // ── setHost ─────────────────────────────────────────────────────────────

  it("constructs correct base URL", async () => {
    client.setHost("myplotter.local", 8080);
    mockFetch.mockResolvedValueOnce(mockResponse("<Idle|MPos:0,0,0>"));
    await client.getStatus();
    expect(mockFetch).toHaveBeenCalledWith(
      "http://myplotter.local:8080/state",
      expect.any(Object),
    );
  });

  // ── getStatus variants ──────────────────────────────────────────────────

  it("parses Run state with line numbers from getStatus", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse("<Run|MPos:5.000,10.000,0.000|Ln:42,100>"),
    );
    const status = await client.getStatus();
    expect(status.state).toBe("Run");
    expect(status.lineNum).toBe(42);
    expect(status.lineTotal).toBe(100);
  });

  it("parses Hold sub-state from getStatus", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse("<Hold:0|MPos:0.000,0.000,0.000>"),
    );
    const status = await client.getStatus();
    expect(status.state).toBe("Hold");
  });

  it("returns Unknown for unrecognised state", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse("<Banana|MPos:0.000,0.000,0.000>"),
    );
    const status = await client.getStatus();
    expect(status.state).toBe("Unknown");
  });

  // ── sendCommand 3.x ─────────────────────────────────────────────────────

  it("sends command via POST for fw 3.x", async () => {
    // Force fwMajor to 3 by accessing private field
    (client as any).fwMajor = 3;
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    const result = await client.sendCommand("G0 X10");
    expect(result).toBe("ok");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/command"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  // ── listSDFiles error ───────────────────────────────────────────────────

  it("throws on SD card error status from listSDFiles", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({ status: "SD CARD READER FAILED" }),
    );
    await expect(client.listSDFiles("/")).rejects.toThrow(
      /SD card.*READER FAILED/,
    );
  });

  it("throws on unexpected JSON from listSDFiles", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => "not json",
      json: async () => {
        throw new Error("not json");
      },
      headers: new Headers(),
    } as unknown as Response);
    await expect(client.listSDFiles("/")).rejects.toThrow(
      /unexpected response/i,
    );
  });

  // ── ensureSdDirectory ───────────────────────────────────────────────────

  it("3.x: creates a missing SD folder, with slashes left unencoded in path", async () => {
    (client as any).fwMajor = 3;
    mockFetch
      .mockResolvedValueOnce(mockResponse({ files: [], path: "/" }))
      .mockResolvedValueOnce(mockResponse("ok"));
    await client.ensureSdDirectory("/my job");
    const url = String(mockFetch.mock.calls[1][0]);
    expect(url).toContain("/upload?path=/&action=createdir&filename=my%20job");
    expect(url).not.toContain("%2F");
  });

  it("leaves an SD folder that is already listed alone", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({ files: [{ name: "job", size: "-1" }], path: "/" }),
    );
    await client.ensureSdDirectory("/job");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("3.x: creates each missing level of a nested SD folder, parent first", async () => {
    (client as any).fwMajor = 3;
    const listing = (path: string) => mockResponse({ files: [], path });
    mockFetch.mockImplementation(async (url: string) =>
      String(url).includes("action=createdir") ? mockResponse("ok") : listing(decodeURIComponent(new URL(String(url)).searchParams.get("path") ?? "/")),
    );
    await client.ensureSdDirectory("/a/b");
    const urls = mockFetch.mock.calls.map(([u]) => String(u));
    const creates = urls.filter((u) => u.includes("action=createdir"));
    expect(creates).toHaveLength(2);
    expect(creates[0]).toContain("path=/&action=createdir&filename=a");
    expect(creates[1]).toContain("path=/a&action=createdir&filename=b");
    expect(urls.some((u) => u.includes("%2F"))).toBe(false);
  });

  it("does not create a folder it could not check for, and does not throw", async () => {
    mockFetch.mockRejectedValue(new Error("SD card: No SD card"));
    await expect(client.ensureSdDirectory("/job")).resolves.toBeUndefined();
    expect(mockFetch.mock.calls.some(([u]) => String(u).includes("action=createdir"))).toBe(false);
  });

  it("3.x: carries on to the next level when a folder cannot be created", async () => {
    (client as any).fwMajor = 3;
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("action=createdir")) return mockResponse("nope", 500);
      return mockResponse({ files: [], path: "/" });
    });
    await expect(client.ensureSdDirectory("/a/b")).resolves.toBeUndefined();
    const creates = mockFetch.mock.calls.filter(([u]) => String(u).includes("action=createdir"));
    expect(creates).toHaveLength(2);
  });

  it("makes nothing for the root", async () => {
    await client.ensureSdDirectory("/");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  // ── createSdFolder / deleteSdFolder ─────────────────────────────────────

  /** Answers folder actions with "ok" and listings with `listed`. */
  function sdMachine(listed: Array<{ name: string; size: string }>) {
    mockFetch.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method !== "GET" || String(url).includes("action=")
        ? mockResponse("ok")
        : mockResponse({ files: listed, path: "/" }),
    );
  }

  it("4.x: creates a folder with WebDAV MKCOL, never the /upload action that crashes it", async () => {
    (client as any).fwMajor = 4;
    sdMachine([{ name: "new #1", size: "-1" }]);
    await client.createSdFolder("/plots/new #1");
    expect(mockFetch.mock.calls[0][0]).toBe("http://192.168.1.100:80/sd/plots/new%20%231");
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: "MKCOL" });
    expect(mockFetch.mock.calls.some(([u]) => String(u).includes("action="))).toBe(false);
  });

  it("4.x: deletes a folder with WebDAV DELETE", async () => {
    (client as any).fwMajor = 4;
    sdMachine([]);
    await client.deleteSdFolder("/plots/old");
    expect(mockFetch.mock.calls[0][0]).toBe("http://192.168.1.100:80/sd/plots/old");
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });

  it("4.x: makes upload folders with MKCOL too", async () => {
    (client as any).fwMajor = 4;
    sdMachine([]);
    await client.ensureSdDirectory("/job");
    const mkcol = mockFetch.mock.calls.filter(([, init]) => init?.method === "MKCOL");
    expect(mkcol.map(([u]) => String(u))).toEqual(["http://192.168.1.100:80/sd/job"]);
    expect(mockFetch.mock.calls.some(([u]) => String(u).includes("action="))).toBe(false);
  });

  it("takes a slow reply as done when the listing shows the folder", async () => {
    (client as any).fwMajor = 4;
    mockFetch.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "MKCOL") throw Object.assign(new Error("aborted"), { name: "TimeoutError" });
      return mockResponse({ files: [{ name: "slow", size: "-1" }], path: "/" });
    });
    await expect(client.createSdFolder("/slow")).resolves.toBeUndefined();
  });

  it("passes on a refusal that is not a timeout", async () => {
    (client as any).fwMajor = 4;
    mockFetch.mockResolvedValue(mockResponse("no", 500));
    await expect(client.createSdFolder("/x")).rejects.toThrow(/HTTP 500/);
  });

  it("3.x: creates a folder inside the given parent, then checks it is listed", async () => {
    (client as any).fwMajor = 3;
    sdMachine([{ name: "new #1", size: "-1" }]);
    await client.createSdFolder("/plots/new #1");
    const urls = mockFetch.mock.calls.map(([u]) => String(u));
    expect(urls[0]).toContain("/upload?path=/plots&action=createdir&filename=new%20%231");
    expect(urls[1]).toContain("/upload?path=/plots");
    expect(urls.some((u) => u.includes("%2F"))).toBe(false);
  });

  it("says so when the machine did not create the folder", async () => {
    sdMachine([]);
    await expect(client.createSdFolder("/jobs")).rejects.toThrow(/did not create the folder "jobs"/);
  });

  it("3.x: deletes a folder, then checks it is gone", async () => {
    (client as any).fwMajor = 3;
    sdMachine([{ name: "other", size: "-1" }]);
    await client.deleteSdFolder("/jobs");
    expect(String(mockFetch.mock.calls[0][0])).toContain("/upload?path=/&action=deletedir&filename=jobs");
  });

  it("says so when the machine did not delete the folder", async () => {
    sdMachine([{ name: "jobs", size: "-1" }]);
    await expect(client.deleteSdFolder("/jobs")).rejects.toThrow(/did not delete the folder "jobs"/);
  });

  it("refuses to create or delete the root", async () => {
    await expect(client.createSdFolder("/")).rejects.toThrow(/no folder/i);
    await expect(client.deleteSdFolder("/")).rejects.toThrow(/no folder/i);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  // ── deleteFile ──────────────────────────────────────────────────────────

  it("sends WebDAV DELETE to /sd/ for SD delete (4.x)", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.deleteFile("/old.gcode", "sd");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/sd/old.gcode"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("sends delete via REST DELETE for localFS (4.x)", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.deleteFile("/myfile.txt", "fs");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/localfs/myfile.txt"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("sends REST GET /upload?action=delete for SD delete (3.x)", async () => {
    (client as any).fwMajor = 3;
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.deleteFile("/job.gcode", "sd");
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("/upload?");
    expect(url).toContain("action=delete");
    expect(url).toContain("filename=job.gcode");
    // path param should be the directory (%2F for root)
    expect(url).toContain("path=%2F");
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: "GET" });
  });

  it("sends $LocalFS/Delete command for 3.x firmware", async () => {
    (client as any).fwMajor = 3;
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.deleteFile("/config.yaml", "fs");
    // 3.x uses POST /command with commandText body
    const body = decodeURIComponent(mockFetch.mock.calls[0][1]?.body as string);
    expect(body).toContain("$LocalFS/Delete=/config.yaml");
  });

  // ── Job control ─────────────────────────────────────────────────────────

  it("pauseJob sends '!' realtime via sendCommand fallback", async () => {
    // No WS connected → falls back to HTTP sendCommand
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.pauseJob();
    expect(mockFetch).toHaveBeenCalled();
  });

  it("resumeJob sends '~' realtime via sendCommand fallback", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.resumeJob();
    expect(mockFetch).toHaveBeenCalled();
  });

  it("abortJob sends 0x18 realtime via sendCommand fallback", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.abortJob();
    expect(mockFetch).toHaveBeenCalled();
  });

  it("pause, resume and abort reject when the HTTP fallback cannot reach the machine", async () => {
    mockFetch.mockRejectedValue(new Error("fetch failed"));
    await expect(client.pauseJob()).rejects.toThrow("fetch failed");
    await expect(client.resumeJob()).rejects.toThrow("fetch failed");
    await expect(client.abortJob()).rejects.toThrow("fetch failed");
  });

  it("job controls count an empty HTTP reply as acted on (FluidNC 4.1)", async () => {
    mockFetch.mockResolvedValue(mockResponse(""));
    await expect(client.pauseJob()).resolves.toBeUndefined();
  });

  // FluidNC 4.0.x runs a realtime byte sent over HTTP as a line of text and
  // replies with its help text; the machine does not pause. This is the
  // sequence from #170's log: commandText refused with no WebSocket, then plain.
  it.each([
    ["pauseJob", "!"],
    ["resumeJob", "~"],
    ["abortJob", "\x18"],
  ] as const)("%s rejects when the machine ran %j as text, not as a realtime command", async (method, char) => {
    mockFetch
      .mockResolvedValueOnce(mockResponse("WebSocket dead", 500))
      .mockResolvedValueOnce(
        mockResponse("HLP:$$ $+ $# $S $L $G $I $N $x=val $Nx=line $J=line $SLP $C $X $H $F $E=err ~ ! ? ctrl-x\n"),
      );
    await expect(client[method]()).rejects.toThrow(/did not act on it .*HLP:/);
    expect(mockFetch.mock.calls[1][0]).toContain(`/command?plain=${encodeURIComponent(char)}`);
  });

  it("job controls reject an error reply over HTTP", async () => {
    mockFetch.mockResolvedValue(mockResponse("error:20\n"));
    await expect(client.pauseJob()).rejects.toThrow('did not act on it (it replied "error:20")');
  });

  it("job controls reject when HTTP is blocked during motion", async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse("WebSocket dead", 500))
      .mockResolvedValueOnce(mockResponse("Try again when not moving\n", 503));
    // Refused by the controller itself, before the reply is looked at.
    await expect(client.pauseJob()).rejects.toThrow(/HTTP 503/);
  });

  // ── Remote path encoding ────────────────────────────────────────────────

  it("encodeRemotePath encodes each segment but keeps the slashes", () => {
    expect(encodeRemotePath("/plots/my job #2 50%?.gcode")).toBe(
      "/plots/my%20job%20%232%2050%25%3F.gcode",
    );
    expect(encodeRemotePath("/plain.gcode")).toBe("/plain.gcode");
    expect(encodeRemotePath("/")).toBe("/");
  });

  it("fetchFileText encodes characters that would otherwise cut the URL short", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("G0 X1"));
    await client.fetchFileText("/plots/take #2.gcode", "sdcard");
    expect(mockFetch.mock.calls[0][0]).toBe(
      "http://192.168.1.100:80/sd/plots/take%20%232.gcode",
    );
  });

  it("deleteFile on 4.x encodes the path it deletes", async () => {
    (client as any).fwMajor = 4;
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.deleteFile("/50% done?.gcode", "sd");
    expect(mockFetch.mock.calls[0][0]).toBe(
      "http://192.168.1.100:80/sd/50%25%20done%3F.gcode",
    );
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });

  it("downloadFile encodes the path it requests", async () => {
    // The request is all this test needs; fail it once it has been made.
    mockFetch.mockRejectedValueOnce(new Error("stop here"));
    await expect(
      client.downloadFile("/a#b.gcode", "/tmp/unused.gcode", "internal"),
    ).rejects.toThrow("stop here");
    expect(mockFetch.mock.calls[0][0]).toBe(
      "http://192.168.1.100:80/localfs/a%23b.gcode",
    );
  });

  // ── fetchFileText ───────────────────────────────────────────────────────

  it("fetches SD card file text via /sd/ prefix", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("G0 X10 Y10\nG1 X20 Y20"));
    const text = await client.fetchFileText("/test.gcode", "sdcard");
    expect(text).toContain("G0 X10 Y10");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/sd/test.gcode"),
      expect.any(Object),
    );
  });

  it("fetches LocalFS file text via /localfs/ prefix", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("config data"));
    const text = await client.fetchFileText("/config.yaml", "internal");
    expect(text).toBe("config data");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/localfs/config.yaml"),
      expect.any(Object),
    );
  });

  // ── probeFirmwareVersion ────────────────────────────────────────────────

  it("parses v4.x from [ESP800] response", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse(
        "FW version: FluidNC v4.0.1 # webcommunication: Sync: 80 # ...",
      ),
    );
    const result = await client.probeFirmwareVersion();
    expect(result).not.toBeNull();
    expect(result!.major).toBe(4);
    expect(result!.version).toBe("4.0.1");
    expect(result!.wsPort).toBe(80);
  });

  it("parses v3.x from [ESP800] response with port 81", async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse(
        "FW version: FluidNC v3.9.7 # webcommunication: Sync: 81 # ...",
      ),
    );
    const result = await client.probeFirmwareVersion();
    expect(result!.major).toBe(3);
    expect(result!.wsPort).toBe(81);
  });

  it("falls back to strategy 2 (POST) when strategy 1 fails", async () => {
    // Strategy 1 fails
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    // Strategy 2 succeeds
    mockFetch.mockResolvedValueOnce(
      mockResponse("FW version: FluidNC v4.1.0 # webcommunication: Sync: 80"),
    );
    const result = await client.probeFirmwareVersion();
    expect(result!.major).toBe(4);
  });

  it("falls back to strategy 3 ($I) when strategies 1+2 fail", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    mockFetch.mockResolvedValueOnce(
      mockResponse("[VER:3.9.7.FluidNC v3.9.7:]"),
    );
    const result = await client.probeFirmwareVersion();
    expect(result!.major).toBe(3);
    expect(result!.wsPort).toBeNull(); // no webcommunication field in $I
  });

  it("returns null when all probe strategies fail", async () => {
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    const result = await client.probeFirmwareVersion();
    expect(result).toBeNull();
  });

  it("emits probe failure message when strategy throws non-Error", async () => {
    const consoleEvents: string[] = [];
    client.on("console", (msg) => consoleEvents.push(msg));

    mockFetch.mockRejectedValueOnce("network-down");
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));
    mockFetch.mockResolvedValueOnce(mockResponse("", 500));

    const result = await client.probeFirmwareVersion();
    expect(result).toBeNull();
    expect(consoleEvents.some((msg) => msg.includes("network-down"))).toBe(
      true,
    );
  });

  it("returns null when responses contain no version info", async () => {
    // All succeed but body has no version
    mockFetch.mockResolvedValueOnce(mockResponse("no version here"));
    mockFetch.mockResolvedValueOnce(mockResponse("still nothing"));
    mockFetch.mockResolvedValueOnce(mockResponse("nope"));
    const result = await client.probeFirmwareVersion();
    expect(result).toBeNull();
  });

  // ── disconnectWebSocket ─────────────────────────────────────────────────

  it("disconnectWebSocket resets fwMajor to null", () => {
    (client as any).fwMajor = 4;
    client.disconnectWebSocket();
    expect((client as any).fwMajor).toBeNull();
  });

  it("disconnectWebSocket clears reconnect timer and closes ws", () => {
    vi.useFakeTimers();
    try {
      (client as any).wsReconnectTimer = setTimeout(() => {}, 60_000);
      const mockWs = { close: vi.fn() };
      (client as any).ws = mockWs;

      client.disconnectWebSocket();

      expect((client as any).wsReconnectTimer).toBeNull();
      expect(mockWs.close).toHaveBeenCalledWith(1000);
      expect((client as any).ws).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("disconnectWebSocket tolerates ws close errors", () => {
    const mockWs = {
      close: vi.fn(() => {
        throw new Error("already closed");
      }),
    };
    (client as any).ws = mockWs;

    expect(() => client.disconnectWebSocket()).not.toThrow();
    expect((client as any).ws).toBeNull();
  });

  // ── Generation counter ──────────────────────────────────────────────────

  it("increments wsGeneration on disconnectWebSocket", () => {
    const gen1 = (client as any).wsGeneration;
    client.disconnectWebSocket();
    const gen2 = (client as any).wsGeneration;
    expect(gen2).toBeGreaterThan(gen1);
  });

  it("killWs clears timer and terminates socket", () => {
    vi.useFakeTimers();
    try {
      (client as any).wsReconnectTimer = setTimeout(() => {}, 60_000);
      const mockWs = { terminate: vi.fn() };
      (client as any).ws = mockWs;

      (client as any).killWs();

      expect((client as any).wsReconnectTimer).toBeNull();
      expect(mockWs.terminate).toHaveBeenCalledTimes(1);
      expect((client as any).ws).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("killWs tolerates terminate errors", () => {
    const mockWs = {
      terminate: vi.fn(() => {
        throw new Error("already dead");
      }),
    };
    (client as any).ws = mockWs;

    expect(() => (client as any).killWs()).not.toThrow();
    expect((client as any).ws).toBeNull();
  });

  // ── sendRealtime via open WebSocket (line 196) ──────────────────────────

  /** An open socket whose sends succeed, or fail with `sendError`. */
  const openWs = (sendError?: Error) => ({
    readyState: 1 /* OPEN */,
    send: vi.fn((_data: string, cb?: (err?: Error) => void) => cb?.(sendError)),
  });

  describe("requestStatus", () => {
    const idle = { state: "Idle" } as MachineStatus;

    it("sends '?' over an open WebSocket and resolves with the report that follows", async () => {
      const mockWs = { readyState: 1, send: vi.fn() };
      (client as any).ws = mockWs;
      const pending = client.requestStatus();
      expect(mockWs.send).toHaveBeenCalledWith("?");
      expect(mockFetch).not.toHaveBeenCalled();
      client.emit("status", idle);
      await expect(pending).resolves.toBe(idle);
      expect(client.listenerCount("status")).toBe(0);
      (client as any).ws = null;
    });

    it("falls back to HTTP, which carries the report on 4.1", async () => {
      mockFetch.mockResolvedValueOnce(mockResponse("<Idle|MPos:0.000,0.000,0.000>\nok"));
      await expect(client.requestStatus()).resolves.toMatchObject({ state: "Idle" });
    });

    it("rejects when no report arrives in time, as from 4.0 over HTTP", async () => {
      vi.useFakeTimers();
      try {
        mockFetch.mockResolvedValueOnce(mockResponse("[HLP:$$ $+ $# $S $L $G $I $N $x=val $Nx=line $J=line $SLP $C $X $H $F $E=err ~ ! ? ctrl-x]\nok"));
        const pending = client.requestStatus(3000);
        const assertion = expect(pending).rejects.toThrow("did not answer a status request");
        await vi.advanceTimersByTimeAsync(3000);
        await assertion;
        expect(client.listenerCount("status")).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it("pauseJob sends '!' directly via WebSocket when WS is open", async () => {
    const mockWs = openWs();
    (client as any).ws = mockWs;
    await client.pauseJob();
    expect(mockWs.send).toHaveBeenCalledWith("!", expect.any(Function));
    expect(mockFetch).not.toHaveBeenCalled();
    (client as any).ws = null;
  });

  it("resumeJob sends '~' directly via WebSocket when WS is open", async () => {
    const mockWs = openWs();
    (client as any).ws = mockWs;
    await client.resumeJob();
    expect(mockWs.send).toHaveBeenCalledWith("~", expect.any(Function));
    (client as any).ws = null;
  });

  it("abortJob sends 0x18 directly via WebSocket when WS is open", async () => {
    const mockWs = openWs();
    (client as any).ws = mockWs;
    await client.abortJob();
    expect(mockWs.send).toHaveBeenCalledWith("\x18", expect.any(Function));
    (client as any).ws = null;
  });

  it("abortJob rejects when the WebSocket send fails", async () => {
    (client as any).ws = openWs(new Error("socket hang up"));
    await expect(client.abortJob()).rejects.toThrow("socket hang up");
    (client as any).ws = null;
  });

  // ── resolveHost DNS fallback (lines 49-53) ─────────────────────────────

  it("resolveHost returns the original hostname when DNS lookup fails", async () => {
    // ".invalid" TLD is RFC-guaranteed to never resolve
    const result = await (client as any).resolveHost("bogus.host.invalid");
    expect(result).toBe("bogus.host.invalid");
  });

  it("resolveHost returns resolved address on successful lookup", async () => {
    const result = await (client as any).resolveHost("127.0.0.1");
    expect(result).toBe("127.0.0.1");
  });

  // ── connectWebSocket explicit wsPort override (lines 534-537) ──────────

  it("connectWebSocket with wsPort override still probes, and only the port is overridden", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    const probeSpy = vi
      .spyOn(client as any, "probeFirmwareVersion")
      .mockResolvedValue({ major: 3, version: "3.9.1", wsPort: 81 });
    const fwEvents: (string | null)[] = [];
    client.on("firmware", (info) => fwEvents.push(info));

    await client.connectWebSocket("192.168.1.10", 80, 8888);

    expect(probeSpy).toHaveBeenCalledWith("http://192.168.1.10:80");
    expect((client as any).wsPort).toBe(8888);
    // The machine is still known to be 3.x, so commands use its conventions.
    expect((client as any).fwMajor).toBe(3);
    expect(fwEvents).toEqual(["FluidNC v3.9.1"]);
    expect(openWsSpy).toHaveBeenCalled();

    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.sendCommand("$H");
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: "POST" });

    openWsSpy.mockRestore();
    probeSpy.mockRestore();
  });

  it("connectWebSocket with wsPort override resolves the hostname for HTTP", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    vi.spyOn(client as any, "resolveHost").mockResolvedValue("192.168.1.10");
    vi.spyOn(client as any, "probeFirmwareVersion").mockResolvedValue(null);

    await client.connectWebSocket("myplotter.local", 80, 81);

    expect((client as any).wsPort).toBe(81);
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.sendCommand("$H");
    expect(mockFetch.mock.calls[0][0]).toContain("http://192.168.1.10:80/command");

    openWsSpy.mockRestore();
  });

  it("connectWebSocket forgets the previous machine's firmware when the probe fails", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    vi.spyOn(client as any, "probeFirmwareVersion").mockResolvedValue(null);
    (client as any).fwMajor = 3;
    (client as any).fwInfo = "FluidNC v3.9.1";
    const fwEvents: (string | null)[] = [];
    client.on("firmware", (info) => fwEvents.push(info));

    await client.connectWebSocket("192.168.1.10", 80);

    expect((client as any).fwMajor).toBeNull();
    expect(fwEvents).toEqual([null]);
    openWsSpy.mockRestore();
  });

  // ── disconnect / reconnect while a connect is still probing ─────────────

  it("a disconnect during connect stops the connection from opening", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    let finishProbe!: (probe: unknown) => void;
    const probeSpy = vi
      .spyOn(client as any, "probeFirmwareVersion")
      .mockReturnValue(new Promise((resolve) => (finishProbe = resolve)));

    const connecting = client.connectWebSocket("192.168.1.10", 80);
    const outcome = expect(connecting).rejects.toBeInstanceOf(ConnectSupersededError);
    // Let the connect reach the probe before the user disconnects.
    await vi.waitFor(() => expect(probeSpy).toHaveBeenCalled());
    client.disconnectWebSocket();
    finishProbe({ major: 4, version: "4.0.1", wsPort: 80 });

    await outcome;
    expect(openWsSpy).not.toHaveBeenCalled();
    expect((client as any).wsEnabled).toBe(false);
    expect((client as any).fwMajor).not.toBe(4);
    openWsSpy.mockRestore();
  });

  it("a newer connect supersedes one that is still probing", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    let finishFirstProbe!: (probe: unknown) => void;
    const probeSpy = vi
      .spyOn(client as any, "probeFirmwareVersion")
      .mockReturnValueOnce(new Promise((resolve) => (finishFirstProbe = resolve)))
      .mockResolvedValueOnce({ major: 4, version: "4.0.1", wsPort: 80 });

    const first = client.connectWebSocket("192.168.1.10", 80);
    const firstOutcome = expect(first).rejects.toBeInstanceOf(ConnectSupersededError);
    await vi.waitFor(() => expect(probeSpy).toHaveBeenCalledTimes(1));
    await client.connectWebSocket("192.168.1.20", 80);
    finishFirstProbe({ major: 3, version: "3.9.1", wsPort: 81 });

    await firstOutcome;
    // The second machine's details stand; the first probe changed nothing.
    expect((client as any).fwMajor).toBe(4);
    expect((client as any).wsPort).toBe(80);
    expect((client as any).wsHost).toBe("192.168.1.20");
    expect(openWsSpy).toHaveBeenCalledTimes(1);
    openWsSpy.mockRestore();
  });

  // ── connectWebSocket without wsPort, probe succeeds ────────────────────

  it("connectWebSocket without wsPort uses firmware-probed WS port", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    const resolveHostSpy = vi
      .spyOn(client as any, "resolveHost")
      .mockResolvedValue("192.168.1.10");
    const probeSpy = vi
      .spyOn(client as any, "probeFirmwareVersion")
      .mockResolvedValue({ major: 4, version: "4.0.1", wsPort: 80 });

    await client.connectWebSocket("myplotter.local", 80);

    expect(probeSpy).toHaveBeenCalled();
    expect((client as any).fwMajor).toBe(4);
    expect((client as any).wsPort).toBe(80);
    openWsSpy.mockRestore();
    resolveHostSpy.mockRestore();
    probeSpy.mockRestore();
  });

  it("connectWebSocket updates REST base URL to resolved IP for subsequent commands", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    const resolveHostSpy = vi
      .spyOn(client as any, "resolveHost")
      .mockResolvedValue("192.168.1.10");
    const probeSpy = vi
      .spyOn(client as any, "probeFirmwareVersion")
      .mockResolvedValue({ major: 4, version: "4.0.1", wsPort: 80 });

    await client.connectWebSocket("myplotter.local", 80);

    mockFetch.mockReset();
    mockFetch.mockResolvedValueOnce(mockResponse("ok"));
    await client.sendCommand("$H");

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("http://192.168.1.10:80/command?commandText="),
      expect.objectContaining({ method: "GET" }),
    );

    openWsSpy.mockRestore();
    resolveHostSpy.mockRestore();
    probeSpy.mockRestore();
  });

  it("connectWebSocket emits firmware event on probe success", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    vi.spyOn(client as any, "resolveHost").mockResolvedValue("192.168.1.10");
    vi.spyOn(client as any, "probeFirmwareVersion").mockResolvedValue({
      major: 4,
      version: "4.0.1",
      wsPort: 80,
    });

    const fwEvents: (string | null)[] = [];
    client.on("firmware", (info) => fwEvents.push(info));

    await client.connectWebSocket("myplotter.local", 80);

    expect(fwEvents).toContain("FluidNC v4.0.1");
    openWsSpy.mockRestore();
  });

  it("connectWebSocket uses version heuristic when probe returns null wsPort", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    vi.spyOn(client as any, "resolveHost").mockResolvedValue("192.168.1.5");
    vi.spyOn(client as any, "probeFirmwareVersion").mockResolvedValue({
      major: 3,
      version: "3.9.7",
      wsPort: null, // no webcommunication field
    });

    await client.connectWebSocket("oldplotter.local", 80);

    // major < 4 → heuristic wsPort = 81
    expect((client as any).wsPort).toBe(81);
    openWsSpy.mockRestore();
  });

  // ── connectWebSocket without wsPort, probe fails ────────────────────────

  it("connectWebSocket defaults to HTTP port when probe fails", async () => {
    const openWsSpy = vi
      .spyOn(client as any, "openWs")
      .mockImplementation(() => {});
    vi.spyOn(client as any, "resolveHost").mockResolvedValue("192.168.1.20");
    vi.spyOn(client as any, "probeFirmwareVersion").mockResolvedValue(null);

    const fwEvents: (string | null)[] = [];
    client.on("firmware", (info) => fwEvents.push(info));

    await client.connectWebSocket("unknown.local", 80);

    expect((client as any).wsPort).toBe(80);
    expect((client as any).fwInfo).toBeNull();
    expect(fwEvents).toContain(null);
    openWsSpy.mockRestore();
  });

  // ── openWs WebSocket event handlers ────────────────────────────────────

  // ── No listing while a job is in progress (#170) ────────────────────────
  // FluidNC 4.0.x drops every connection, and the job with it, when the SD
  // card is listed over HTTP mid-job.

  describe("file listing during a job", () => {
    beforeEach(() => {
      (client as any).wsEnabled = true;
      (client as any).openWs();
    });

    afterEach(() => {
      (client as any).wsEnabled = false;
      vi.useRealTimers();
    });

    const report = (raw: string) =>
      wsCapture.instances[wsCapture.instances.length - 1].emit("message", raw);
    const sdListing = () => mockResponse({ files: [], path: "/", status: "ok" });

    it.each(["<Run|MPos:0,0,0>", "<Hold:0|MPos:0,0,0>", "<Door:1|MPos:0,0,0>"])(
      "refuses both listings without asking the machine while it reports %s",
      async (raw) => {
        report(raw);
        await expect(client.listSDFiles("/")).rejects.toBeInstanceOf(JobInProgressError);
        await expect(client.listFiles("/")).rejects.toThrow(LISTING_PAUSED_DURING_JOB);
        expect(mockFetch).not.toHaveBeenCalled();
      },
    );

    it("lists again once the machine reports Idle", async () => {
      report("<Run|MPos:0,0,0>");
      await expect(client.listSDFiles("/")).rejects.toBeInstanceOf(JobInProgressError);
      report("<Idle|MPos:0,0,0>");
      mockFetch.mockResolvedValueOnce(sdListing());
      await expect(client.listSDFiles("/")).resolves.toEqual([]);
    });

    it("waits for the first status report after connecting, and refuses if a job is running", async () => {
      const sd = client.listSDFiles("/");
      const fs = client.listFiles("/");
      await Promise.resolve();
      expect(mockFetch).not.toHaveBeenCalled();
      report("<Run|MPos:0,0,0>");
      await expect(sd).rejects.toBeInstanceOf(JobInProgressError);
      await expect(fs).rejects.toBeInstanceOf(JobInProgressError);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("lists after the first status report when the machine is idle", async () => {
      mockFetch.mockResolvedValueOnce(sdListing());
      const sd = client.listSDFiles("/");
      report("<Idle|MPos:0,0,0>");
      await expect(sd).resolves.toEqual([]);
    });

    it("goes ahead, once, when no status report arrives", async () => {
      vi.useFakeTimers();
      mockFetch.mockResolvedValue(sdListing());
      const first = client.listSDFiles("/");
      await vi.advanceTimersByTimeAsync(3000);
      await expect(first).resolves.toEqual([]);
      // A controller that never reports does not slow every listing.
      await expect(client.listSDFiles("/")).resolves.toEqual([]);
    });

    it("forgets the last state on disconnect", async () => {
      report("<Run|MPos:0,0,0>");
      client.disconnectWebSocket();
      mockFetch.mockResolvedValueOnce(sdListing());
      await expect(client.listSDFiles("/")).resolves.toEqual([]);
    });
  });

  describe("openWs event handlers", () => {
    beforeEach(() => {
      client = new FluidNCClient();
      client.setHost("192.168.1.100", 80);
      (client as any).wsEnabled = true;
    });

    afterEach(() => {
      // Prevent reconnect timers from leaking
      (client as any).wsEnabled = false;
    });

    function lastWs() {
      return wsCapture.instances[wsCapture.instances.length - 1];
    }

    it("'open' event emits console message and sends $RI=500", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("open");

      expect(consoleEvents).toContain("[terraForge] WebSocket connected");
      expect(lastWs().send).toHaveBeenCalledWith("$RI=500\n");
    });

    it("'message' with status string emits status event", () => {
      const statusEvents: unknown[] = [];
      client.on("status", (s) => statusEvents.push(s));

      (client as any).openWs();
      lastWs().emit("message", "<Idle|MPos:1.000,2.000,0.000>");

      expect(statusEvents).toHaveLength(1);
      expect((statusEvents[0] as any).state).toBe("Idle");
    });

    it("'message' with PING emits ping event and suppresses console", () => {
      const pingEvents: unknown[] = [];
      const consoleEvents: string[] = [];
      client.on("ping", () => pingEvents.push(true));
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("message", "PING");

      expect(pingEvents).toHaveLength(1);
      expect(consoleEvents).toHaveLength(0);
    });

    it("'message' with PING:<...> also emits ping and suppresses console", () => {
      const pingEvents: unknown[] = [];
      client.on("ping", () => pingEvents.push(true));

      (client as any).openWs();
      lastWs().emit("message", "PING:60000:60000");

      expect(pingEvents).toHaveLength(1);
    });

    it("'message' with currentID: suppresses console output", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("message", "currentID:12345");

      expect(consoleEvents).toHaveLength(0);
    });

    it("'message' with ACTIVE_ID: suppresses console output", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("message", "ACTIVE_ID:session1");

      expect(consoleEvents).toHaveLength(0);
    });

    it("'message' with regular text emits console event", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("message", "ok");

      expect(consoleEvents).toContain("ok");
    });

    it("'close' event schedules reconnect", () => {
      vi.useFakeTimers();
      const openWsSpy = vi.spyOn(client as any, "openWs");

      (client as any).openWs();
      (client as any).wsEnabled = true; // keep reconnect loop alive
      lastWs().emit("close", 1006, Buffer.from(""));

      vi.advanceTimersByTime(5000);
      // openWs should have been called again via scheduleReconnect
      expect(openWsSpy).toHaveBeenCalledTimes(2);

      vi.useRealTimers();
    });

    it("'error' with 503 does not emit console message", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("error", new Error("HTTP 503 Bad Gateway"));

      // Only WS-internal console messages (none for 503)
      expect(consoleEvents.some((m) => !m.startsWith("[terraForge]"))).toBe(
        false,
      );
    });

    it("'error' with HTTP 200 switches wsPort to 81", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).wsPort = 80;
      (client as any).openWs();
      lastWs().emit("error", new Error("Unexpected server response: 200"));

      expect((client as any).wsPort).toBe(81);
      expect(consoleEvents.some((m) => m.includes("port 81"))).toBe(true);
    });

    it("'error' with non-503 non-HTTP200 emits console error message", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      lastWs().emit("error", new Error("ECONNREFUSED"));

      expect(consoleEvents.some((m) => m.includes("WebSocket error"))).toBe(
        true,
      );
    });

    it("stale-generation open event is ignored", () => {
      const consoleEvents: string[] = [];
      client.on("console", (msg) => consoleEvents.push(msg));

      (client as any).openWs();
      // Bump generation so the handlers are stale
      (client as any).wsGeneration++;
      lastWs().emit("open");

      expect(consoleEvents).toHaveLength(0);
    });
  });
});
