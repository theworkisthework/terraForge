import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, readdir, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import {
  DEFAULT_APP_CONFIG,
  DEFAULT_MACHINE_CONFIGS,
  createPersistence,
  normalizeMachineConfig,
  type CorruptFileReport,
} from "../../../src/main/config/persistence";
import { createMachineConfig } from "../../helpers/factories";

describe("main config persistence", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "terraforge-persist-"));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("returns cloned default machine configs when file is missing", async () => {
    const persistence = createPersistence(tempDir);

    const first = await persistence.loadConfigs();
    expect(first).toEqual([
      {
        id: "terrapen-default",
        name: "TerraPen (Default)",
        bedWidth: 594,
        bedHeight: 420,
        origin: "bottom-left",
        penType: "stepper",
        penUpCommand: "G0Z5",
        penDownCommand: "G0Z0",
        invertZJogControls: false,
        penDownDelayMs: 0,
        penUpDelayMs: 0,
        jogSpeed: 6000,
        drawSpeed: 6000,
        connection: { type: "wifi", host: "terrapen.local", port: 80 },
      },
    ]);

    first[0].connection.host = "mutated.local";

    const second = await persistence.loadConfigs();

    expect(second[0].connection.host).toBe("terrapen.local");
    expect(second).not.toBe(first);
  });

  describe("a machine's ink service stations", () => {
    const station = { id: "tray", name: "Tray", type: "dip", x: 150, y: 20, dwellMs: 300 };
    const storeConfig = (extra: Record<string, unknown>) =>
      writeFile(
        join(tempDir, "machine-configs.json"),
        JSON.stringify([{ ...DEFAULT_MACHINE_CONFIGS[0], ...extra }]),
        "utf-8",
      );

    it("are loaded and saved with its config", async () => {
      await storeConfig({ inkServiceStations: [station] });
      const persistence = createPersistence(tempDir);

      const [config] = await persistence.loadConfigs();
      expect(config.inkServiceStations).toEqual([station]);

      await persistence.saveConfigs([{ ...config, inkServiceStations: [{ ...station, x: 99 }] } as typeof config]);
      const [saved] = await persistence.loadConfigs();
      expect(saved.inkServiceStations?.[0].x).toBe(99);
    });

    it("lose entries that are not stations", async () => {
      await storeConfig({ inkServiceStations: [station, null, { id: "no-position", name: "x", type: "dip" }, "junk"] });
      const [config] = await createPersistence(tempDir).loadConfigs();
      expect(config.inkServiceStations).toEqual([station]);
    });

    it.each([["not a list", { stations: [] }], ["empty", []], ["all unusable", [null]]])(
      "are left out, for the defaults to apply, when %s",
      async (_case, value) => {
        await storeConfig({ inkServiceStations: value });
        const [config] = await createPersistence(tempDir).loadConfigs();
        expect(config).not.toHaveProperty("inkServiceStations");
      },
    );
  });

  describe("custom page sizes", () => {
    const pageSizesPath = () => join(tempDir, "page-sizes.json");

    it("are none, and no file is written, when page-sizes.json is missing", async () => {
      expect(await createPersistence(tempDir).loadCustomPageSizes()).toEqual([]);
      expect(await readdir(tempDir)).toEqual([]);
    });

    it("round-trip, kept portrait", async () => {
      const persistence = createPersistence(tempDir);
      await persistence.saveCustomPageSizes([
        { id: "card", name: "Card", widthMM: 150, heightMM: 100 },
      ]);

      expect(await createPersistence(tempDir).loadCustomPageSizes()).toEqual([
        { id: "card", name: "Card", widthMM: 100, heightMM: 150 },
      ]);
    });

    it("drop the copies of built-in sizes an older file was seeded with, but keep edited ones", async () => {
      await writeFile(
        pageSizesPath(),
        JSON.stringify([
          { id: "a2", name: "A2", widthMM: 420, heightMM: 594 },
          { id: "letter", name: "Letter", widthMM: 215.9, heightMM: 279.4 },
          { id: "a4", name: "A4 trimmed", widthMM: 200, heightMM: 287 },
          { id: "postcard", name: "Postcard", widthMM: 105, heightMM: 148 },
        ]),
        "utf-8",
      );

      expect(await createPersistence(tempDir).loadCustomPageSizes()).toEqual([
        { id: "a4", name: "A4 trimmed", widthMM: 200, heightMM: 287 },
        { id: "postcard", name: "Postcard", widthMM: 105, heightMM: 148 },
      ]);
    });

    it("leave out unusable entries and repeated ids", async () => {
      await writeFile(
        pageSizesPath(),
        JSON.stringify([
          { id: "ok", name: "OK", widthMM: 100, heightMM: 200 },
          { id: "ok", name: "Again", widthMM: 100, heightMM: 200 },
          { id: "zero", name: "Zero", widthMM: 0, heightMM: 200 },
          { id: "unnamed", name: " ", widthMM: 100, heightMM: 200 },
          { name: "No id", widthMM: 100, heightMM: 200 },
          { id: "text", name: "Text", widthMM: "100", heightMM: 200 },
          null,
        ]),
        "utf-8",
      );

      expect(await createPersistence(tempDir).loadCustomPageSizes()).toEqual([
        { id: "ok", name: "OK", widthMM: 100, heightMM: 200 },
      ]);
    });

    it("are none when page-sizes.json is not a list, which is set aside and reported", async () => {
      await writeFile(pageSizesPath(), JSON.stringify({ id: "card", name: "Card" }), "utf-8");
      const reports: CorruptFileReport[] = [];

      const persistence = createPersistence(tempDir, { onCorruptFile: (r) => reports.push(r) });

      expect(await persistence.loadCustomPageSizes()).toEqual([]);
      expect(reports).toHaveLength(1);
      expect(reports[0].backupPath).toBeTruthy();
    });

    it("are none when page-sizes.json is malformed, which is set aside and reported", async () => {
      await writeFile(pageSizesPath(), "{not-valid-json", "utf-8");
      const reports: CorruptFileReport[] = [];

      const persistence = createPersistence(tempDir, { onCorruptFile: (r) => reports.push(r) });

      expect(await persistence.loadCustomPageSizes()).toEqual([]);
      expect(reports).toHaveLength(1);
      expect(reports[0].path).toBe(pageSizesPath());
    });
  });

  describe("saving", () => {
    it("round-trips machine configs and leaves no temporary file behind", async () => {
      const persistence = createPersistence(tempDir);
      const config = { ...DEFAULT_MACHINE_CONFIGS[0], id: "mine", name: "Mine" };

      await persistence.saveConfigs([config]);

      expect(await persistence.loadConfigs()).toEqual([config]);
      expect(await readdir(tempDir)).toEqual(["machine-configs.json"]);
    });

    it("round-trips the app config", async () => {
      const persistence = createPersistence(tempDir);

      await persistence.saveAppConfig({
        debugLoggingEnabled: true,
        showConsoleTimestamps: false,
      });

      expect(await persistence.loadAppConfig()).toEqual({
        debugLoggingEnabled: true,
        showConsoleTimestamps: false,
      });
      expect(await readdir(tempDir)).toEqual(["app-config.json"]);
    });

    it("applies updates made together one after another, losing none", async () => {
      const persistence = createPersistence(tempDir);
      await persistence.saveConfigs([]);
      const named = (id: string) => ({ ...DEFAULT_MACHINE_CONFIGS[0], id });

      // Without the queue each update would read the same empty list and
      // the last to save would win.
      await Promise.all(
        ["a", "b", "c", "d"].map((id) =>
          persistence.updateConfigs((configs) => [...configs, named(id)]),
        ),
      );

      const saved = await persistence.loadConfigs();
      expect(saved.map((config) => config.id)).toEqual(["a", "b", "c", "d"]);
    });

    it("does not write when an update returns null", async () => {
      const persistence = createPersistence(tempDir);

      await persistence.updateConfigs(() => null);

      expect(await readdir(tempDir)).toEqual([]);
    });

    it("keeps saving after an update throws", async () => {
      const persistence = createPersistence(tempDir);

      await expect(
        persistence.updateConfigs(() => {
          throw new Error("bad change");
        }),
      ).rejects.toThrow("bad change");
      await persistence.saveConfigs([]);

      expect(await persistence.loadConfigs()).toEqual([]);
    });
  });

  describe("a corrupt file", () => {
    const backupsIn = async (dir: string) =>
      (await readdir(dir)).filter((name) => name.endsWith(".bak"));

    it("is moved aside and reported, and defaults are used", async () => {
      const configPath = join(tempDir, "machine-configs.json");
      await writeFile(configPath, '[{"id":"mine","name":"Mi', "utf-8");
      const reports: CorruptFileReport[] = [];
      const persistence = createPersistence(tempDir, {
        onCorruptFile: (report) => reports.push(report),
      });

      const configs = await persistence.loadConfigs();

      expect(configs).toEqual(DEFAULT_MACHINE_CONFIGS);
      const backups = await backupsIn(tempDir);
      expect(backups).toHaveLength(1);
      expect(backups[0]).toMatch(/^machine-configs\.json\.\d{8}T\d{6}\.bak$/);
      expect(reports).toEqual([
        { path: configPath, backupPath: join(tempDir, backups[0]) },
      ]);
      // The damaged contents survive for recovery by hand
      expect(await readFile(join(tempDir, backups[0]), "utf-8")).toBe(
        '[{"id":"mine","name":"Mi',
      );
    });

    it("survives the save that follows", async () => {
      await writeFile(join(tempDir, "machine-configs.json"), "", "utf-8");
      const persistence = createPersistence(tempDir);

      await persistence.updateConfigs((configs) => configs);

      const [backup] = await backupsIn(tempDir);
      expect(await readFile(join(tempDir, backup), "utf-8")).toBe("");
      expect(await persistence.loadConfigs()).toEqual(DEFAULT_MACHINE_CONFIGS);
    });

    it("is reported once, not on every later load", async () => {
      await writeFile(join(tempDir, "machine-configs.json"), "{}", "utf-8");
      const reports: CorruptFileReport[] = [];
      const persistence = createPersistence(tempDir, {
        onCorruptFile: (report) => reports.push(report),
      });

      await persistence.loadConfigs();
      await persistence.loadConfigs();

      expect(reports).toHaveLength(1);
      expect(await backupsIn(tempDir)).toHaveLength(1);
    });

    it("applies to the app config too", async () => {
      await writeFile(join(tempDir, "app-config.json"), "not json", "utf-8");
      const reports: CorruptFileReport[] = [];
      const persistence = createPersistence(tempDir, {
        onCorruptFile: (report) => reports.push(report),
      });

      expect(await persistence.loadAppConfig()).toEqual(DEFAULT_APP_CONFIG);
      expect(reports).toHaveLength(1);
      expect(await backupsIn(tempDir)).toHaveLength(1);
    });

    it("does not set aside a readable file with unknown or missing fields", async () => {
      await writeFile(
        join(tempDir, "app-config.json"),
        JSON.stringify({ debugLoggingEnabled: true, somethingNew: 1 }),
        "utf-8",
      );
      const reports: CorruptFileReport[] = [];
      const persistence = createPersistence(tempDir, {
        onCorruptFile: (report) => reports.push(report),
      });

      expect(await persistence.loadAppConfig()).toEqual({
        debugLoggingEnabled: true,
        showConsoleTimestamps: true,
      });
      expect(reports).toEqual([]);
    });
  });
});

describe("normalizeMachineConfig puck height", () => {
  it("keeps a positive puck height", () => {
    const cfg = normalizeMachineConfig(createMachineConfig({ puckHeightMM: 3 }));
    expect(cfg.puckHeightMM).toBe(3);
  });

  it("leaves out a zero, negative or missing puck height", () => {
    for (const puckHeightMM of [0, -2, undefined]) {
      const cfg = normalizeMachineConfig(createMachineConfig({ puckHeightMM }));
      expect("puckHeightMM" in cfg).toBe(false);
    }
  });
});

describe("normalizeMachineConfig page offset", () => {
  it("keeps a page offset that moves the page", () => {
    const cfg = normalizeMachineConfig(createMachineConfig({ pageOffset: { x: 120, y: -4.5 } }));
    expect(cfg.pageOffset).toEqual({ x: 120, y: -4.5 });
  });

  it("leaves out a missing, zero or unusable page offset", () => {
    for (const pageOffset of [undefined, { x: 0, y: 0 }, { x: Number.NaN, y: 3 }, { x: 1 } as never]) {
      const cfg = normalizeMachineConfig(createMachineConfig({ pageOffset }));
      expect("pageOffset" in cfg).toBe(false);
    }
  });
});

